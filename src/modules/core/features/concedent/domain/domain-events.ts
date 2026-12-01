import {
    type DomainEventFromDefinition,
    defineDomainEvent,
} from "@/building-blocks/domain/events";

export const ConcedentCreatedEvent = defineDomainEvent(
    "core.concedent.created.v1",
)<{
    readonly concedentId: string;
    readonly organizationId: string;
}>();

export type ConcedentCreatedEvent = DomainEventFromDefinition<
    typeof ConcedentCreatedEvent
>;

export const ConcedentUpdatedEvent = defineDomainEvent(
    "core.concedent.updated.v1",
)<{
    readonly concedentId: string;
    readonly organizationId: string;
}>();

export type ConcedentUpdatedEvent = DomainEventFromDefinition<
    typeof ConcedentUpdatedEvent
>;
