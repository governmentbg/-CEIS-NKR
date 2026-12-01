import { beforeEach, describe, expect, it, vi } from "vitest";
import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { expectFailureResult } from "@/tests/default-assertions";
import { updateCurrentUserProfileImage } from "../../application/update-current-user-profile-image/update-current-user-profile-image";
import { updateCurrentUserProfileImageAction } from "../../application/update-current-user-profile-image/update-current-user-profile-image.action";

const mocks = vi.hoisted(() => ({
    revalidatePath: vi.fn(),
}));

vi.mock("next/cache", () => ({
    revalidatePath: mocks.revalidatePath,
}));

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        getPublicDocumentUrl: vi.fn(),
        validateForAttach: vi.fn(),
    },
}));

vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal()),
        authorizationService: {
            getRequiredCurrentUserContext: vi.fn(),
        },
    }),
);

vi.mock(
    "../../application/update-current-user-profile-image/update-current-user-profile-image",
    () => ({
        updateCurrentUserProfileImage: vi.fn(),
    }),
);

const userId = "11111111-1111-7111-8111-111111111111";
const documentId = "33333333-3333-7333-8333-333333333333";
const imageUrl = `/documents/${documentId}`;
const document = { id: documentId };

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(
        authorizationService.getRequiredCurrentUserContext,
    ).mockResolvedValue({
        id: userId,
    } as never);
    vi.mocked(documentService.validateForAttach).mockResolvedValue(
        success(document) as never,
    );
    vi.mocked(documentService.getPublicDocumentUrl).mockReturnValue(imageUrl);
    vi.mocked(updateCurrentUserProfileImage).mockResolvedValue(
        success({ imageUrl }),
    );
});

describe("updateCurrentUserProfileImageAction", () => {
    describe("failure", () => {
        it("rejects an invalid document id before attaching anything", async () => {
            // Arrange
            const input = { documentId: "not-a-uuid" };

            // Act
            const result = await updateCurrentUserProfileImageAction(input);

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.core.userProfile.updateImageFailed,
            );
            expect(documentService.validateForAttach).not.toHaveBeenCalled();
            expect(updateCurrentUserProfileImage).not.toHaveBeenCalled();
        });

        it("returns the failure of the use case without revalidating the page", async () => {
            // Arrange
            const useCaseFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: str.core.userProfile.updateImageFailed,
                resource: "user",
            });
            vi.mocked(updateCurrentUserProfileImage).mockResolvedValue(
                useCaseFailure,
            );

            // Act
            const result = await updateCurrentUserProfileImageAction({
                documentId,
            });

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(mocks.revalidatePath).not.toHaveBeenCalled();
        });
    });
});
