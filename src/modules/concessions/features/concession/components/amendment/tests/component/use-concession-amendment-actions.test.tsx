import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    push: vi.fn(),
    refresh: vi.fn(),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
    translateErrorMessageKeyword: vi.fn(),
    createConcessionAmendmentAction: vi.fn(),
    deleteConcessionAction: vi.fn(),
    discardConcessionAmendmentAction: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));

vi.mock("sonner", () => ({
    toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

vi.mock("@/building-blocks/application/forms", () => ({
    formValidationService: {
        translateErrorMessageKeyword: mocks.translateErrorMessageKeyword,
    },
}));

vi.mock(
    "@/building-blocks/application/localization-client",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/application/localization-client")
        >()),
        useTranslator: () => (keyword: string) => keyword,
    }),
);

vi.mock(
    "../../../../application/create-concession-amendment/create-concession-amendment.action",
    () => ({
        createConcessionAmendmentAction: mocks.createConcessionAmendmentAction,
    }),
);

vi.mock(
    "../../../../application/delete-concession/delete-concession.action",
    () => ({ deleteConcessionAction: mocks.deleteConcessionAction }),
);

vi.mock(
    "../../../../application/discard-concession-amendment/discard-concession-amendment.action",
    () => ({
        discardConcessionAmendmentAction:
            mocks.discardConcessionAmendmentAction,
    }),
);

import { str } from "@/building-blocks/application/localization-client";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { useConcessionAmendmentActions } from "../../use-concession-amendment-actions";

const organizationId = "11111111-1111-7111-8111-111111111111";
const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const amendmentId = "019ee082-1de6-7000-a92b-01af505a2bb7";
const originalConcessionId = "019ee082-1de6-7000-a92b-01af505a2bb8";
const listingPath = `/concedent/${organizationId}/concessions`;
const amendmentDetailPath = `/concedent/${organizationId}/concessions/${amendmentId}`;
const originalDetailPath = `/concedent/${organizationId}/concessions/${originalConcessionId}`;

const notFound = failure({
    kind: failureKind.notFound,
    messageKeyword: str.concessions.errors.notFound,
});

function renderActions() {
    return renderHook(() => useConcessionAmendmentActions(organizationId));
}

beforeEach(() => {
    vi.clearAllMocks();
    mocks.translateErrorMessageKeyword.mockImplementation(
        (keyword: string) => `translated:${keyword}`,
    );
});

describe("useConcessionAmendmentActions", () => {
    describe("success", () => {
        it("opens the new amendment and announces its creation", async () => {
            // Arrange
            mocks.createConcessionAmendmentAction.mockResolvedValue(
                success({ amendmentId }),
            );
            const { result } = renderActions();

            // Act
            await act(async () => {
                result.current.createAmendment(concessionId);
            });

            // Assert
            expect(mocks.createConcessionAmendmentAction).toHaveBeenCalledWith({
                concessionId,
            });
            expect(mocks.toastSuccess).toHaveBeenCalledWith(
                str.concessions.amendment.created,
            );
            expect(mocks.push).toHaveBeenCalledWith(amendmentDetailPath);
        });

        it("returns to the original concession after discarding an amendment when asked to", async () => {
            // Arrange
            mocks.discardConcessionAmendmentAction.mockResolvedValue(
                success({ originalConcessionId }),
            );
            const { result } = renderActions();

            // Act
            await act(async () => {
                result.current.discardAmendment(amendmentId, {
                    redirectToOriginal: true,
                });
            });

            // Assert
            expect(mocks.toastSuccess).toHaveBeenCalledWith(
                str.concessions.amendment.discarded,
            );
            expect(mocks.push).toHaveBeenCalledWith(originalDetailPath);
        });

        it("stays on the page after discarding an amendment without a redirect", async () => {
            // Arrange
            mocks.discardConcessionAmendmentAction.mockResolvedValue(
                success({ originalConcessionId }),
            );
            const { result } = renderActions();

            // Act
            await act(async () => {
                result.current.discardAmendment(amendmentId);
            });

            // Assert
            expect(mocks.toastSuccess).toHaveBeenCalledWith(
                str.concessions.amendment.discarded,
            );
            expect(mocks.push).not.toHaveBeenCalled();
        });

        it("returns to the concession listing after deleting a concession when asked to", async () => {
            // Arrange
            mocks.deleteConcessionAction.mockResolvedValue(success());
            const { result } = renderActions();

            // Act
            await act(async () => {
                result.current.deleteConcession(concessionId, {
                    redirectToListing: true,
                });
            });

            // Assert
            expect(mocks.deleteConcessionAction).toHaveBeenCalledWith({
                concessionId,
            });
            expect(mocks.toastSuccess).toHaveBeenCalledWith(
                str.concessions.delete.deleted,
            );
            expect(mocks.push).toHaveBeenCalledWith(listingPath);
        });

        it("refreshes the current page after deleting a concession without a redirect", async () => {
            // Arrange
            mocks.deleteConcessionAction.mockResolvedValue(success());
            const { result } = renderActions();

            // Act
            await act(async () => {
                result.current.deleteConcession(concessionId);
            });

            // Assert
            expect(mocks.refresh).toHaveBeenCalledTimes(1);
            expect(mocks.push).not.toHaveBeenCalled();
        });

        it("shows the translated error and does not navigate when creating an amendment fails", async () => {
            // Arrange
            mocks.createConcessionAmendmentAction.mockResolvedValue(notFound);
            const { result } = renderActions();

            // Act
            await act(async () => {
                result.current.createAmendment(concessionId);
            });

            // Assert
            expect(mocks.translateErrorMessageKeyword).toHaveBeenCalledWith(
                notFound.error.messageKeyword,
                expect.any(Function),
            );
            expect(mocks.toastError).toHaveBeenCalledWith(
                `translated:${notFound.error.messageKeyword}`,
            );
            expect(mocks.toastSuccess).not.toHaveBeenCalled();
            expect(mocks.push).not.toHaveBeenCalled();
        });

        it("shows the translated error and does not navigate when discarding an amendment fails", async () => {
            // Arrange
            mocks.discardConcessionAmendmentAction.mockResolvedValue(notFound);
            const { result } = renderActions();

            // Act
            await act(async () => {
                result.current.discardAmendment(amendmentId, {
                    redirectToOriginal: true,
                });
            });

            // Assert
            expect(mocks.toastError).toHaveBeenCalledWith(
                `translated:${notFound.error.messageKeyword}`,
            );
            expect(mocks.toastSuccess).not.toHaveBeenCalled();
            expect(mocks.push).not.toHaveBeenCalled();
        });

        it("shows the translated error and does not refresh when deleting a concession fails", async () => {
            // Arrange
            mocks.deleteConcessionAction.mockResolvedValue(notFound);
            const { result } = renderActions();

            // Act
            await act(async () => {
                result.current.deleteConcession(concessionId);
            });

            // Assert
            expect(mocks.toastError).toHaveBeenCalledWith(
                `translated:${notFound.error.messageKeyword}`,
            );
            expect(mocks.refresh).not.toHaveBeenCalled();
            expect(mocks.toastSuccess).not.toHaveBeenCalled();
        });
    });
});
