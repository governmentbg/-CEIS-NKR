import "server-only";

import { authorizationService } from "../../infrastructure/authorization/authorization-service";
import { getRequestIpAddress } from "../../infrastructure/http/request-ip";
import {
    type ApplicationLogContext,
    type ApplicationLogModuleType,
    type ApplicationLogOperationType,
    createApplicationLogEntry,
} from "../domain/application-log-entry";
import { applicationLogRepository } from "../infrastructure/application-log-repository";
import {
    type ApplicationLogActor,
    applicationLogActorContext,
} from "./application-log-actor-context";

type ApplicationLogOperation = {
    readonly moduleType: ApplicationLogModuleType;
    readonly operationType: ApplicationLogOperationType;
};

export type LogCurrentUserOperationInput = ApplicationLogOperation & {
    readonly context?: ApplicationLogContext | null;
};

type WriteCurrentUserOperationLog = (
    context?: ApplicationLogContext | null,
) => Promise<void>;

export async function prepareCurrentUserOperationLog(
    operation: ApplicationLogOperation,
): Promise<WriteCurrentUserOperationLog> {
    const actor = await resolveActor(operation);

    return (context) => writeEntry(operation, actor, context);
}

export async function logCurrentUserOperation(
    input: LogCurrentUserOperationInput,
): Promise<void> {
    const writeLog = await prepareCurrentUserOperationLog(input);

    await writeLog(input.context);
}

async function writeEntry(
    operation: ApplicationLogOperation,
    actor: ApplicationLogActor,
    context: ApplicationLogContext | null | undefined,
): Promise<void> {
    const entryResult = createApplicationLogEntry({
        moduleType: operation.moduleType,
        operationType: operation.operationType,
        createdByUserId: actor.userId,
        context,
        ipAddress: actor.ipAddress,
    });

    if (!entryResult.isSuccess) {
        throw new Error(
            `${describeOperation(operation)}: the entry is invalid (${JSON.stringify(entryResult.error)}).`,
        );
    }

    await applicationLogRepository.create(entryResult.value);
}

async function resolveActor(
    operation: ApplicationLogOperation,
): Promise<ApplicationLogActor> {
    const ambientActor = applicationLogActorContext.getCurrentActor();

    if (ambientActor) {
        return ambientActor;
    }

    const [currentUser, ipAddress] = await Promise.all([
        authorizationService.getCurrentUserContext(),
        getRequestIpAddress(),
    ]);

    if (!currentUser) {
        throw new Error(
            `${describeOperation(operation)}: no current user could be resolved from the application log actor context or the request session.`,
        );
    }

    return { userId: currentUser.id, ipAddress };
}

function describeOperation(operation: ApplicationLogOperation): string {
    return `Cannot write the application log entry for operation "${operation.operationType}" of module "${operation.moduleType}"`;
}
