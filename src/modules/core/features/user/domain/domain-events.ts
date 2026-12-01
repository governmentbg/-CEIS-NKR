import {
    type DomainEventFromDefinition,
    defineDomainEvent,
} from "@/building-blocks/domain/events";

export const UserProfileImageUpdatedEvent = defineDomainEvent(
    "core.user.profile-image.updated.v1",
)<{
    readonly newImageDocumentId: string;
    readonly oldImageDocumentId: string | null;
    readonly userId: string;
}>();

export type UserProfileImageUpdatedEvent = DomainEventFromDefinition<
    typeof UserProfileImageUpdatedEvent
>;
