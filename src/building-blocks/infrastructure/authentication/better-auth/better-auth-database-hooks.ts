import type { BetterAuthOptions } from "better-auth";

// Imported by file path rather than the application-log barrel: the barrel also
// exports `logCurrentUserOperation`, which resolves the current user through the
// authorization service and therefore imports Better Auth back into this file's
// import graph.
import { applicationLogService } from "../../../application-log/application/application-log-service";
import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "../../../application-log/domain/application-log-entry";
import { getRequestIpAddress } from "../../http";
import { activeOrganizationReadOnlyRepository } from "../active-organization-read-only-repository";

export const databaseHooks = {
    session: {
        create: {
            before: async (session) => {
                const activeOrganization = await getInitialActiveOrganization(
                    session.userId,
                );

                return {
                    data: {
                        ...session,
                        activeOrganizationId: activeOrganization?.id ?? null,
                        activeOrganizationType:
                            activeOrganization?.organizationType ?? null,
                    },
                };
            },
            after: async (session) => {
                await applicationLogService.log({
                    moduleType: applicationLogModuleType.user,
                    operationType: applicationLogOperationType.logIn,
                    createdByUserId: session.userId,
                    ipAddress: await getRequestIpAddress(),
                });
            },
        },
        update: {
            before: async (session) => {
                if (!("activeOrganizationId" in session)) {
                    return;
                }

                return {
                    data: {
                        ...session,
                        activeOrganizationType: await getActiveOrganizationType(
                            session.activeOrganizationId,
                        ),
                    },
                };
            },
        },
    },
} satisfies BetterAuthOptions["databaseHooks"];

async function getInitialActiveOrganization(userId: string): Promise<{
    id: string;
    organizationType: string;
} | null> {
    return await activeOrganizationReadOnlyRepository.findInitialActiveOrganization(
        userId,
    );
}

async function getActiveOrganizationType(
    activeOrganizationId: unknown,
): Promise<string | null> {
    if (typeof activeOrganizationId !== "string") {
        return null;
    }

    return await activeOrganizationReadOnlyRepository.findOrganizationTypeById(
        activeOrganizationId,
    );
}
