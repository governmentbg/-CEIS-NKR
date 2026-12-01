import { beforeEach, describe, expect, it, vi } from "vitest";
import { documentService } from "@/building-blocks/document";
import { UserProfileImageUpdatedDeleteOldImage } from "../../application/domain-event-handlers/user-profile-image-updated-delete-old-image";
import { UserProfileImageUpdatedEvent } from "../../domain/domain-events";
import { usersReadOnlyRepository } from "../../infrastructure/users-read-only-repository";

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        deleteById: vi.fn(),
    },
}));

vi.mock("../../infrastructure/users-read-only-repository", () => ({
    usersReadOnlyRepository: {
        findImageDocumentId: vi.fn(),
    },
}));

const userId = "11111111-1111-7111-8111-111111111111";
const oldImageDocumentId = "33333333-3333-7333-8333-333333333333";
const newImageDocumentId = "44444444-4444-7444-8444-444444444444";

function createEvent(oldDocumentId: string | null, newDocumentId: string) {
    return UserProfileImageUpdatedEvent.create({
        newImageDocumentId: newDocumentId,
        oldImageDocumentId: oldDocumentId,
        userId,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("UserProfileImageUpdatedDeleteOldImage", () => {
    describe("success", () => {
        it("deletes the replaced image once the user no longer references it", async () => {
            // Arrange
            vi.mocked(
                usersReadOnlyRepository.findImageDocumentId,
            ).mockResolvedValue(newImageDocumentId);
            const event = createEvent(oldImageDocumentId, newImageDocumentId);

            // Act
            await UserProfileImageUpdatedDeleteOldImage.handle(event);

            // Assert
            expect(
                usersReadOnlyRepository.findImageDocumentId,
            ).toHaveBeenCalledWith(userId);
            expect(documentService.deleteById).toHaveBeenCalledWith(
                oldImageDocumentId,
            );
        });

        it("keeps the old image when the user still references it", async () => {
            // Arrange
            vi.mocked(
                usersReadOnlyRepository.findImageDocumentId,
            ).mockResolvedValue(oldImageDocumentId);
            const event = createEvent(oldImageDocumentId, newImageDocumentId);

            // Act
            await UserProfileImageUpdatedDeleteOldImage.handle(event);

            // Assert
            expect(documentService.deleteById).not.toHaveBeenCalled();
        });

        it("does nothing when the user had no previous image", async () => {
            // Arrange
            const event = createEvent(null, newImageDocumentId);

            // Act
            await UserProfileImageUpdatedDeleteOldImage.handle(event);

            // Assert
            expect(
                usersReadOnlyRepository.findImageDocumentId,
            ).not.toHaveBeenCalled();
            expect(documentService.deleteById).not.toHaveBeenCalled();
        });

        it("does nothing when the image did not change", async () => {
            // Arrange
            const event = createEvent(oldImageDocumentId, oldImageDocumentId);

            // Act
            await UserProfileImageUpdatedDeleteOldImage.handle(event);

            // Assert
            expect(
                usersReadOnlyRepository.findImageDocumentId,
            ).not.toHaveBeenCalled();
            expect(documentService.deleteById).not.toHaveBeenCalled();
        });
    });
});
