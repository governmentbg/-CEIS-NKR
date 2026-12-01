import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    push: vi.fn(),
    refresh: vi.fn(),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
    translateErrorMessageKeyword: vi.fn(),
    createProcedureAmendmentAction: vi.fn(),
    discardProcedureAmendmentAction: vi.fn(),
    deleteProcedureAction: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));
vi.mock("sonner", () => ({
    toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));
vi.mock("@/building-blocks/application/forms", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/application/forms")
    >()),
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
        useTranslator: () => (keyword: string) => `t:${keyword}`,
    }),
);
vi.mock(
    "../../application/create-procedure-amendment/create-procedure-amendment.action",
    () => ({
        createProcedureAmendmentAction: mocks.createProcedureAmendmentAction,
    }),
);
vi.mock(
    "../../application/discard-procedure-amendment/discard-procedure-amendment.action",
    () => ({
        discardProcedureAmendmentAction: mocks.discardProcedureAmendmentAction,
    }),
);
vi.mock("../../application/delete-procedure/delete-procedure.action", () => ({
    deleteProcedureAction: mocks.deleteProcedureAction,
}));

import { str } from "@/building-blocks/application/localization-client";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { useAmendmentActions } from "../../components/amendment/use-amendment-actions";

const organizationId = "019ee082-0000-7000-a92b-00af505a2bb6";
const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const amendmentId = "019ee082-2000-7000-a92b-02af505a2bb6";
const listingPath = `/concedent/${organizationId}/procedures`;
const procedurePath = `/concedent/${organizationId}/procedures/${procedureId}`;
const amendmentPath = `/concedent/${organizationId}/procedures/${amendmentId}`;
const errorKeyword = "procedures.errors.notEditable";
const notEditable = failure({
    kind: failureKind.state,
    messageKeyword: errorKeyword,
});

beforeEach(() => {
    vi.clearAllMocks();
    mocks.translateErrorMessageKeyword.mockImplementation(
        (keyword: string) => `translated:${keyword}`,
    );
});

describe("useAmendmentActions", () => {
    describe("success", () => {
        it("creates an amendment, announces it and opens the new amendment", async () => {
            // Arrange
            mocks.createProcedureAmendmentAction.mockResolvedValue(
                success({ amendmentId }),
            );
            const { result } = renderHook(() =>
                useAmendmentActions(organizationId),
            );

            // Act
            await act(async () => {
                result.current.createAmendment(procedureId);
            });

            // Assert
            expect(mocks.createProcedureAmendmentAction).toHaveBeenCalledWith({
                procedureId,
            });
            expect(mocks.toastSuccess).toHaveBeenCalledWith(
                `t:${str.procedures.amendment.created}`,
            );
            expect(mocks.push).toHaveBeenCalledWith(amendmentPath);
        });

        it("discards an amendment and opens the original procedure when asked to redirect", async () => {
            // Arrange
            mocks.discardProcedureAmendmentAction.mockResolvedValue(
                success({ originalProcedureId: procedureId }),
            );
            const { result } = renderHook(() =>
                useAmendmentActions(organizationId),
            );

            // Act
            await act(async () => {
                result.current.discardAmendment(amendmentId, {
                    redirectToOriginal: true,
                });
            });

            // Assert
            expect(mocks.discardProcedureAmendmentAction).toHaveBeenCalledWith({
                amendmentId,
            });
            expect(mocks.toastSuccess).toHaveBeenCalledWith(
                `t:${str.procedures.amendment.discarded}`,
            );
            expect(mocks.push).toHaveBeenCalledWith(procedurePath);
        });

        it("discards an amendment without navigating when no redirect is asked for", async () => {
            // Arrange
            mocks.discardProcedureAmendmentAction.mockResolvedValue(
                success({ originalProcedureId: procedureId }),
            );
            const { result } = renderHook(() =>
                useAmendmentActions(organizationId),
            );

            // Act
            await act(async () => {
                result.current.discardAmendment(amendmentId);
            });

            // Assert
            expect(mocks.toastSuccess).toHaveBeenCalledTimes(1);
            expect(mocks.push).not.toHaveBeenCalled();
        });

        it("deletes a procedure and returns to the listing when asked to redirect", async () => {
            // Arrange
            mocks.deleteProcedureAction.mockResolvedValue(success());
            const { result } = renderHook(() =>
                useAmendmentActions(organizationId),
            );

            // Act
            await act(async () => {
                result.current.deleteProcedure(procedureId, {
                    redirectToListing: true,
                });
            });

            // Assert
            expect(mocks.deleteProcedureAction).toHaveBeenCalledWith({
                procedureId,
            });
            expect(mocks.toastSuccess).toHaveBeenCalledWith(
                `t:${str.procedures.delete.deleted}`,
            );
            expect(mocks.push).toHaveBeenCalledWith(listingPath);
            expect(mocks.refresh).not.toHaveBeenCalled();
        });

        it("deletes a procedure and refreshes the current page when no redirect is asked for", async () => {
            // Arrange
            mocks.deleteProcedureAction.mockResolvedValue(success());
            const { result } = renderHook(() =>
                useAmendmentActions(organizationId),
            );

            // Act
            await act(async () => {
                result.current.deleteProcedure(procedureId);
            });

            // Assert
            expect(mocks.refresh).toHaveBeenCalledTimes(1);
            expect(mocks.push).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("shows the translated error and does not open the amendment when creation fails", async () => {
            // Arrange
            mocks.createProcedureAmendmentAction.mockResolvedValue(notEditable);
            const { result } = renderHook(() =>
                useAmendmentActions(organizationId),
            );

            // Act
            await act(async () => {
                result.current.createAmendment(procedureId);
            });

            // Assert
            expect(mocks.translateErrorMessageKeyword).toHaveBeenCalledWith(
                errorKeyword,
                expect.any(Function),
            );
            expect(mocks.toastError).toHaveBeenCalledWith(
                `translated:${errorKeyword}`,
            );
            expect(mocks.push).not.toHaveBeenCalled();
        });

        it("shows the translated error and keeps the current page when discarding fails", async () => {
            // Arrange
            mocks.discardProcedureAmendmentAction.mockResolvedValue(
                notEditable,
            );
            const { result } = renderHook(() =>
                useAmendmentActions(organizationId),
            );

            // Act
            await act(async () => {
                result.current.discardAmendment(amendmentId, {
                    redirectToOriginal: true,
                });
            });

            // Assert
            expect(mocks.toastError).toHaveBeenCalledWith(
                `translated:${errorKeyword}`,
            );
            expect(mocks.toastSuccess).not.toHaveBeenCalled();
            expect(mocks.push).not.toHaveBeenCalled();
        });

        it("shows the translated error and neither navigates nor refreshes when deletion fails", async () => {
            // Arrange
            mocks.deleteProcedureAction.mockResolvedValue(notEditable);
            const { result } = renderHook(() =>
                useAmendmentActions(organizationId),
            );

            // Act
            await act(async () => {
                result.current.deleteProcedure(procedureId, {
                    redirectToListing: true,
                });
            });

            // Assert
            expect(mocks.toastError).toHaveBeenCalledWith(
                `translated:${errorKeyword}`,
            );
            expect(mocks.push).not.toHaveBeenCalled();
            expect(mocks.refresh).not.toHaveBeenCalled();
        });
    });
});
