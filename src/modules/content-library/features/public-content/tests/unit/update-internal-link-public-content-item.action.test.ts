import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const {
    revalidatePathMock,
    redirectMock,
    requirePublicContentManageAllMock,
    updateInternalLinkPublicContentItemUseCaseMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    redirectMock: vi.fn(),
    requirePublicContentManageAllMock: vi.fn(),
    updateInternalLinkPublicContentItemUseCaseMock: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));
vi.mock("next/navigation", () => ({ redirect: redirectMock }));
vi.mock("../../public-content-authorization-service", () => ({
    publicContentAuthorizationService: {
        requirePublicContentManageAll: requirePublicContentManageAllMock,
    },
}));
vi.mock(
    "../../application/update-internal-link-public-content-item/update-internal-link-public-content-item",
    () => ({
        updateInternalLinkPublicContentItemUseCase:
            updateInternalLinkPublicContentItemUseCaseMock,
    }),
);

const { updateInternalLinkPublicContentItemAction } = await import(
    "../../application/update-internal-link-public-content-item/update-internal-link-public-content-item.action"
);

const validInput = {
    publicContentItemId: createUuid(),
    name: "File link",
    targetType: "file" as const,
    targetId: createUuid(),
    isPublic: "on",
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("updateInternalLinkPublicContentItemAction", () => {
    describe("failure", () => {
        it("returns the validation failure without updating the item", async () => {
            // Arrange
            const input = { ...validInput, name: "" };

            // Act
            const result =
                await updateInternalLinkPublicContentItemAction(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["name"]],
            });
            expect(
                updateInternalLinkPublicContentItemUseCaseMock,
            ).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
            expect(redirectMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating or redirecting", async () => {
            // Arrange
            const useCaseFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: str.contentLibrary.errors.fileNotFound,
                resource: validInput.targetId,
            });
            updateInternalLinkPublicContentItemUseCaseMock.mockResolvedValue(
                useCaseFailure,
            );

            // Act
            const result =
                await updateInternalLinkPublicContentItemAction(validInput);

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(
                updateInternalLinkPublicContentItemUseCaseMock,
            ).toHaveBeenCalledWith({
                publicContentItemId: validInput.publicContentItemId,
                name: validInput.name,
                targetType: validInput.targetType,
                targetId: validInput.targetId,
                isPublic: true,
            });
            expect(revalidatePathMock).not.toHaveBeenCalled();
            expect(redirectMock).not.toHaveBeenCalled();
        });
    });
});
