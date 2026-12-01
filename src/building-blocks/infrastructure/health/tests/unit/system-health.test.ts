import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import * as authentication from "../../../authentication";
import * as blobStorage from "../../../blob-storage";
import * as database from "../../../database";
import * as emails from "../../../emails";
import { logger } from "../../../logging";
import * as queues from "../../../queues";
import { getSystemHealth } from "../../system-health";

const resultLifetimeMilliseconds = 15_000;
const checkTimeoutMilliseconds = 5_000;
const minuteMilliseconds = 60_000;

let currentTime = Date.parse("2100-01-01T00:00:00.000Z");

const queryRaw = vi.fn();
const checkBlobAvailability = vi.fn();
const verifyEmailConnection = vi.fn();

let isSamlAuthMode: MockInstance<typeof authentication.isSamlAuthMode>;
let getEauthConfiguration: MockInstance<
    typeof authentication.getEauthConfiguration
>;
let getLatestWorkerHeartbeat: MockInstance<
    typeof queues.getLatestWorkerHeartbeat
>;
let loggerError: MockInstance<typeof logger.error>;

beforeEach(() => {
    currentTime += 60 * minuteMilliseconds;
    vi.useFakeTimers({ now: currentTime });

    queryRaw.mockReset().mockResolvedValue([{ "?column?": 1 }]);
    checkBlobAvailability.mockReset().mockResolvedValue(undefined);
    verifyEmailConnection.mockReset().mockResolvedValue(undefined);

    vi.spyOn(database, "getDatabaseClient").mockReturnValue({
        $queryRaw: queryRaw,
    } as unknown as database.DatabaseClient);
    vi.spyOn(blobStorage, "getBlobClient").mockReturnValue({
        checkAvailability: checkBlobAvailability,
    } as unknown as ReturnType<typeof blobStorage.getBlobClient>);
    vi.spyOn(emails, "getEmailService").mockReturnValue({
        sendEmail: vi.fn(),
        verifyConnection: verifyEmailConnection,
    });
    isSamlAuthMode = vi
        .spyOn(authentication, "isSamlAuthMode")
        .mockReturnValue(false);
    getEauthConfiguration = vi
        .spyOn(authentication, "getEauthConfiguration")
        .mockResolvedValue(
            {} as Awaited<
                ReturnType<typeof authentication.getEauthConfiguration>
            >,
        );
    getLatestWorkerHeartbeat = vi
        .spyOn(queues, "getLatestWorkerHeartbeat")
        .mockResolvedValue(new Date(currentTime - minuteMilliseconds));
    loggerError = vi.spyOn(logger, "error").mockReturnValue(undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
});

describe("getSystemHealth", () => {
    describe("success", () => {
        it("reports every component up without probing eAuth outside SAML mode", async () => {
            // Arrange
            const expectedHealth = {
                status: "up",
                checks: {
                    database: "up",
                    blobStorage: "up",
                    email: "up",
                    backgroundJobs: "up",
                },
            };

            // Act
            const health = await getSystemHealth();

            // Assert
            expect(health).toEqual(expectedHealth);
            expect(getEauthConfiguration).not.toHaveBeenCalled();
            expect(loggerError).not.toHaveBeenCalled();
        });

        it("probes the eAuth identity provider in SAML mode", async () => {
            // Arrange
            isSamlAuthMode.mockReturnValue(true);

            // Act
            const health = await getSystemHealth();

            // Assert
            expect(getEauthConfiguration).toHaveBeenCalledTimes(1);
            expect(health.checks.eauth).toBe("up");
            expect(health.status).toBe("up");
        });

        it("reports the system down and logs the cause when a component fails", async () => {
            // Arrange
            const failure = new Error("connect ECONNREFUSED");
            checkBlobAvailability.mockRejectedValue(failure);

            // Act
            const health = await getSystemHealth();

            // Assert
            expect(health.status).toBe("down");
            expect(health.checks.blobStorage).toBe("down");
            expect(health.checks.database).toBe("up");
            expect(loggerError).toHaveBeenCalledWith(
                failure,
                "health.check.failed",
                { check: "blobStorage" },
            );
        });

        it("reports a component down when its client cannot even be created", async () => {
            // Arrange
            vi.spyOn(emails, "getEmailService").mockImplementation(() => {
                throw new Error("Expected integer environment value.");
            });

            // Act
            const health = await getSystemHealth();

            // Assert
            expect(health.checks.email).toBe("down");
            expect(health.status).toBe("down");
        });

        it.each([
            ["no heartbeat was ever completed", null],
            ["the latest heartbeat is six minutes old", 6],
        ])(
            "reports background jobs down when %s",
            async (_, heartbeatAgeMinutes) => {
                // Arrange
                getLatestWorkerHeartbeat.mockResolvedValue(
                    heartbeatAgeMinutes === null
                        ? null
                        : new Date(
                              Date.now() -
                                  heartbeatAgeMinutes * minuteMilliseconds,
                          ),
                );

                // Act
                const health = await getSystemHealth();

                // Assert
                expect(health.checks.backgroundJobs).toBe("down");
                expect(health.status).toBe("down");
            },
        );

        it("reports a component down when it does not answer within the timeout", async () => {
            // Arrange
            queryRaw.mockReturnValue(new Promise(() => undefined));

            // Act
            const pendingHealth = getSystemHealth();
            await vi.advanceTimersByTimeAsync(checkTimeoutMilliseconds);
            const health = await pendingHealth;

            // Assert
            expect(health.checks.database).toBe("down");
            expect(health.status).toBe("down");
        });

        it("shares one evaluation between calls inside the result lifetime and re-evaluates after it", async () => {
            // Arrange
            const firstHealth = await getSystemHealth();

            // Act
            const cachedHealth = await getSystemHealth();
            vi.advanceTimersByTime(resultLifetimeMilliseconds);
            await getSystemHealth();

            // Assert
            expect(cachedHealth).toBe(firstHealth);
            expect(queryRaw).toHaveBeenCalledTimes(2);
        });
    });
});
