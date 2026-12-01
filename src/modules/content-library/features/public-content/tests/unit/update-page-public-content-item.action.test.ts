import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const {
    revalidatePathMock,
    redirectMock,
    requirePublicContentManageAllMock,
    updatePagePublicContentItemUseCaseMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    redirectMock: vi.fn(),
    requirePublicContentManageAllMock: vi.fn(),
    updatePagePublicContentItemUseCaseMock: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));
vi.mock("next/navigation", () => ({ redirect: redirectMock }));
vi.mock("../../public-content-authorization-service", () => ({
    publicContentAuthorizationService: {
        requirePublicContentManageAll: requirePublicContentManageAllMock,
    },
}));
vi.mock(
    "../../application/update-page-public-content-item/update-page-public-content-item",
    () => ({
        updatePagePublicContentItemUseCase:
            updatePagePublicContentItemUseCaseMock,
    }),
);

const { updatePagePublicContentItemAction } = await import(
    "../../application/update-page-public-content-item/update-page-public-content-item.action"
);

const validInput = {
    publicContentItemId: createUuid(),
    name: "Guidance page",
    htmlContent: "<p>Guidance</p>",
    isPublic: "on",
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("updatePagePublicContentItemAction", () => {
    describe("failure", () => {
        it("returns the validation failure without updating the page", async () => {
            // Arrange
            const input = { ...validInput, name: "" };

            // Act
            const result = await updatePagePublicContentItemAction(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["name"]],
            });
            expect(
                updatePagePublicContentItemUseCaseMock,
            ).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
            expect(redirectMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating or redirecting", async () => {
            // Arrange
            const useCaseFailure = failure({
                kind: failureKind.notFound,
                messageKeyword:
                    str.contentLibrary.errors.publicContentItemNotFound,
                resource: validInput.publicContentItemId,
            });
            updatePagePublicContentItemUseCaseMock.mockResolvedValue(
                useCaseFailure,
            );

            // Act
            const result = await updatePagePublicContentItemAction(validInput);

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(updatePagePublicContentItemUseCaseMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    publicContentItemId: validInput.publicContentItemId,
                    name: validInput.name,
                    isPublic: true,
                }),
            );
            expect(revalidatePathMock).not.toHaveBeenCalled();
            expect(redirectMock).not.toHaveBeenCalled();
        });
    });
});
