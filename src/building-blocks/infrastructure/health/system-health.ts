import "server-only";

import { getEauthConfiguration, isSamlAuthMode } from "../authentication";
import { getBlobClient } from "../blob-storage";
import { getDatabaseClient } from "../database";
import { getEmailService } from "../emails";
import { logger } from "../logging";
import { getLatestWorkerHeartbeat } from "../queues";

type HealthStatus = "up" | "down";

type SystemHealth = {
    readonly status: HealthStatus;
    readonly checks: Readonly<Record<string, HealthStatus>>;
};

type HealthCheck = () => Promise<unknown>;

const checkTimeoutMilliseconds = 5_000;
// The endpoint is anonymous, so every caller within this window shares one
// evaluation instead of each opening its own SMTP and storage connections.
const resultLifetimeMilliseconds = 15_000;
const maximumWorkerHeartbeatAgeMilliseconds = 5 * 60_000;

let cachedHealth:
    | { readonly health: Promise<SystemHealth>; readonly expiresAt: number }
    | undefined;

export function getSystemHealth(): Promise<SystemHealth> {
    const now = Date.now();

    if (!cachedHealth || cachedHealth.expiresAt <= now) {
        cachedHealth = {
            health: evaluateSystemHealth(),
            expiresAt: now + resultLifetimeMilliseconds,
        };
    }

    return cachedHealth.health;
}

async function evaluateSystemHealth(): Promise<SystemHealth> {
    const entries = await Promise.all(
        Object.entries(getHealthChecks()).map(
            async ([name, check]) =>
                [name, await runCheck(name, check)] as const,
        ),
    );
    const checks = Object.fromEntries(entries);
    const status = entries.every(([, checkStatus]) => checkStatus === "up")
        ? "up"
        : "down";

    return { status, checks };
}

function getHealthChecks(): Record<string, HealthCheck> {
    return {
        database: () => getDatabaseClient().$queryRaw`SELECT 1`,
        blobStorage: () => getBlobClient().checkAvailability(),
        email: () => getEmailService().verifyConnection(),
        backgroundJobs: checkWorkerHeartbeat,
        ...(isSamlAuthMode() ? { eauth: getEauthConfiguration } : {}),
    };
}

async function checkWorkerHeartbeat(): Promise<void> {
    const latestHeartbeat = await getLatestWorkerHeartbeat();

    if (
        latestHeartbeat === null ||
        Date.now() - latestHeartbeat.getTime() >
            maximumWorkerHeartbeatAgeMilliseconds
    ) {
        throw new Error(
            `No background-jobs worker heartbeat completed in the last ${maximumWorkerHeartbeatAgeMilliseconds / 60_000} minutes.`,
        );
    }
}

async function runCheck(
    name: string,
    check: HealthCheck,
): Promise<HealthStatus> {
    let timeout: NodeJS.Timeout | undefined;

    try {
        await Promise.race([
            check(),
            new Promise<never>((_, reject) => {
                timeout = setTimeout(
                    () =>
                        reject(
                            new Error(
                                `Health check timed out after ${checkTimeoutMilliseconds} ms.`,
                            ),
                        ),
                    checkTimeoutMilliseconds,
                );
            }),
        ]);

        return "up";
    } catch (error) {
        logger.error(error, "health.check.failed", { check: name });

        return "down";
    } finally {
        clearTimeout(timeout);
    }
}
