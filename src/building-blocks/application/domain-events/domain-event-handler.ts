import type { DomainEvent } from "../../domain/events";

export const startHandlerExecutionResult = {
    started: "started",
    alreadyCompleted: "already-completed",
} as const;

export type StartHandlerExecutionResult =
    (typeof startHandlerExecutionResult)[keyof typeof startHandlerExecutionResult];

export interface DomainEventHandler<TEvent extends DomainEvent = DomainEvent> {
    readonly eventType: string;
    readonly name: string;
    handle(event: TEvent): Promise<void>;
}
