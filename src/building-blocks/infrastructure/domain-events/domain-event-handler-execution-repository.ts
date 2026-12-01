import "server-only";

import {
    type StartHandlerExecutionResult,
    startHandlerExecutionResult,
} from "../../application/domain-events";
import { createUuid } from "../../domain/ids";

import { getDatabaseClient } from "../database";

export type StartHandlerExecutionInput = {
    readonly queueJobId: string;
    readonly handlerName: string;
};

export type MarkHandlerExecutionCompletedInput = StartHandlerExecutionInput & {
    readonly eventType: string;
};

export const domainEventHandlerExecutionRepository = {
    async start(
        input: StartHandlerExecutionInput,
    ): Promise<StartHandlerExecutionResult> {
        const existingExecution =
            await getDatabaseClient().domainEventHandlerExecution.findUnique({
                where: {
                    queueJobId_handlerName: {
                        queueJobId: input.queueJobId,
                        handlerName: input.handlerName,
                    },
                },
            });

        if (existingExecution) {
            return startHandlerExecutionResult.alreadyCompleted;
        }

        return startHandlerExecutionResult.started;
    },

    async markCompleted(
        input: MarkHandlerExecutionCompletedInput,
    ): Promise<void> {
        await getDatabaseClient().domainEventHandlerExecution.create({
            data: {
                id: createUuid(),
                queueJobId: input.queueJobId,
                eventType: input.eventType,
                handlerName: input.handlerName,
                completedAt: new Date(),
            },
        });
    },
};
