import {
    type DomainEventFromDefinition,
    defineDomainEvent,
} from "@/building-blocks/domain/events";

export const InvitationCreatedEvent = defineDomainEvent(
    "core.organization.invitation.created.v1",
)<{
    readonly invitationId: string;
}>();

export type InvitationCreatedEvent = DomainEventFromDefinition<
    typeof InvitationCreatedEvent
>;
