import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import { documentService } from "@/building-blocks/document";
import {
    type UserProfileImageUpdatedEvent,
    UserProfileImageUpdatedEvent as UserProfileImageUpdatedEventDefinition,
} from "../../domain/domain-events";
import { usersReadOnlyRepository } from "../../infrastructure/users-read-only-repository";

export const UserProfileImageUpdatedDeleteOldImage = {
    eventType: UserProfileImageUpdatedEventDefinition.type,
    name: "core.user.profile-image-updated-delete-old-image",
    async handle(event: UserProfileImageUpdatedEvent): Promise<void> {
        const { newImageDocumentId, oldImageDocumentId, userId } =
            event.payload;

        if (!oldImageDocumentId || oldImageDocumentId === newImageDocumentId) {
            return;
        }

        const imageDocumentId =
            await usersReadOnlyRepository.findImageDocumentId(userId);

        if (imageDocumentId === oldImageDocumentId) {
            return;
        }

        await documentService.deleteById(oldImageDocumentId);
    },
} satisfies DomainEventHandler<UserProfileImageUpdatedEvent>;
