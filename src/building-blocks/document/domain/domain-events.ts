import {
    type DomainEventFromDefinition,
    defineDomainEvent,
} from "../../domain/events";

export const DocumentDeletedEvent = defineDomainEvent("document.deleted.v1")<{
    readonly documentId: string;
    readonly bucket: string;
    readonly cloudName: string;
}>();

export type DocumentDeletedEvent = DomainEventFromDefinition<
    typeof DocumentDeletedEvent
>;
