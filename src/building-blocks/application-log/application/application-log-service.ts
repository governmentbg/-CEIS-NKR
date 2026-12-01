import "server-only";

import { logger } from "../../infrastructure/logging";
import {
    type ApplicationLogContext,
    type ApplicationLogModuleType,
    type ApplicationLogOperationType,
    createApplicationLogEntry,
} from "../domain/application-log-entry";
import { applicationLogRepository } from "../infrastructure/application-log-repository";

export type LogApplicationOperationInput = {
    readonly moduleType: ApplicationLogModuleType;
    readonly operationType: ApplicationLogOperationType;
    readonly createdByUserId: string;
    readonly ipAddress?: string | null;
    readonly context?: ApplicationLogContext | null;
};

export const applicationLogService = {
    // Best-effort: writing the application log must never break the operation
    // it records, so validation and persistence failures are logged and
    // swallowed here instead of being surfaced to the caller.
    async log(input: LogApplicationOperationInput): Promise<void> {
        try {
            const entryResult = createApplicationLogEntry({
                moduleType: input.moduleType,
                operationType: input.operationType,
                createdByUserId: input.createdByUserId,
                context: input.context,
                ipAddress: input.ipAddress,
            });

            if (!entryResult.isSuccess) {
                logger.warn("Failed to create application log entry", {
                    moduleType: input.moduleType,
                    operationType: input.operationType,
                    createdByUserId: input.createdByUserId,
                    error: entryResult.error,
                });
                return;
            }

            await applicationLogRepository.create(entryResult.value);
        } catch (error) {
            logger.error(error, "Error writing application log entry", {
                moduleType: input.moduleType,
                operationType: input.operationType,
                createdByUserId: input.createdByUserId,
            });
        }
    },
};
