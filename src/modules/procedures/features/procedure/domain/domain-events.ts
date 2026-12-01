import {
    type DomainEventFromDefinition,
    defineDomainEvent,
} from "@/building-blocks/domain/events";

// The procedure has determined its concessionaire and has nothing left to do.
// It carries the id alone: the concession the completion produces reads its
// prefill data back through the procedures contract, so the seed shape stays a
// normal function signature instead of a versioned payload persisted in
// `domain_event` rows.
export const ProcedureCompletedEvent = defineDomainEvent(
    "procedures.procedure.completed.v1",
)<{
    readonly procedureId: string;
}>();

export type ProcedureCompletedEvent = DomainEventFromDefinition<
    typeof ProcedureCompletedEvent
>;
