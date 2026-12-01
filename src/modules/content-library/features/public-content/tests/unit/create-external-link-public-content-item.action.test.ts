import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const {
    revalidatePathMock,
    redirectMock,
    requirePublicContentManageAllMock,
    createPublicContentItemUseCaseMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    redirectMock: vi.fn(),
    requirePublicContentManageAllMock: vi.fn(),
    createPublicContentItemUseCaseMock: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));
vi.mock("next/navigation", () => ({ redirect: redirectMock }));
vi.mock("../../public-content-authorization-service", () => ({
    publicContentAuthorizationService: {
        requirePublicContentManageAll: requirePublicContentManageAllMock,
    },
}));
vi.mock(
    "../../application/create-public-content-item/create-public-content-item",
    () => ({
        createPublicContentItemUseCase: createPublicContentItemUseCaseMock,
    }),
);

const { createExternalLinkPublicContentItemAction } = await import(
    "../../application/create-external-link-public-content-item/create-external-link-public-content-item.action"
);

const validInput = {
    name: "Ministry portal",
    externalUrl: "https://example.com/portal",
    isPublic: "on",
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("createExternalLinkPublicContentItemAction", () => {
    describe("failure", () => {
        it("returns the validation failure without creating the item", async () => {
            // Arrange
            const input = { ...validInput, name: "" };

            // Act
            const result =
                await createExternalLinkPublicContentItemAction(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["name"]],
            });
            expect(createPublicContentItemUseCaseMock).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
            expect(redirectMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating or redirecting", async () => {
            // Arrange
            const useCaseFailure = failure({
                kind: failureKind.state,
                messageKeyword:
                    str.contentLibrary.errors.publicContentItemNotFound,
            });
            createPublicContentItemUseCaseMock.mockResolvedValue(
                useCaseFailure,
            );

            // Act
            const result =
                await createExternalLinkPublicContentItemAction(validInput);

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(createPublicContentItemUseCaseMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    name: validInput.name,
                    externalUrl: validInput.externalUrl,
                }),
            );
            expect(revalidatePathMock).not.toHaveBeenCalled();
            expect(redirectMock).not.toHaveBeenCalled();
        });
    });
});
