import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    createProcedureComplaintActionMock,
    deleteProcedureComplaintActionMock,
    pushMock,
} = vi.hoisted(() => ({
    createProcedureComplaintActionMock: vi.fn(),
    deleteProcedureComplaintActionMock: vi.fn(),
    pushMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: pushMock }),
}));

vi.mock("sonner", () => ({
    toast: {
        success: vi.fn(),
        error: vi.fn(),
    },
}));

vi.mock(
    "../../application/create-procedure-complaint/create-procedure-complaint.action",
    () => ({
        createProcedureComplaintAction: createProcedureComplaintActionMock,
    }),
);

vi.mock(
    "../../application/delete-procedure-complaint/delete-procedure-complaint.action",
    () => ({
        deleteProcedureComplaintAction: deleteProcedureComplaintActionMock,
    }),
);

import { toast } from "sonner";
import {
    LocalizationProvider,
    str,
} from "@/building-blocks/application/localization-client";
import { defaultCulture } from "@/building-blocks/domain/culture-type";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { useComplaintActions } from "../../components/use-complaint-actions";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const basePath = "/concedent/org-1/procedures/proc-1";
const procedureComplaintId = "019ee082-1de6-7000-a92b-01af505a2bc1";
const notFoundText = "Процедурата не е намерена";
const createdText = "Жалбата е създадена";
const deletedText = "Жалбата е изтрита";

const languageCatalogue = {
    [str.procedures.errors.notFound]: notFoundText,
    [str.procedures.complaints.create.created]: createdText,
    [str.procedures.complaints.delete.deleted]: deletedText,
} as Parameters<typeof LocalizationProvider>[0]["languageCatalogue"];

function Wrapper({ children }: { readonly children: ReactNode }) {
    return (
        <LocalizationProvider
            languageCatalogue={languageCatalogue}
            locale={defaultCulture}
        >
            {children}
        </LocalizationProvider>
    );
}

function renderComplaintActions() {
    return renderHook(() => useComplaintActions({ basePath, procedureId }), {
        wrapper: Wrapper,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("useComplaintActions", () => {
    describe("success", () => {
        it("creates a complaint, toasts it and opens the new complaint", async () => {
            // Arrange
            createProcedureComplaintActionMock.mockResolvedValue(
                success({ procedureComplaintId }),
            );
            const { result } = renderComplaintActions();

            // Act
            act(() => {
                result.current.createComplaint();
            });

            // Assert
            await waitFor(() =>
                expect(pushMock).toHaveBeenCalledWith(
                    `${basePath}/complaints/${procedureComplaintId}`,
                ),
            );
            expect(createProcedureComplaintActionMock).toHaveBeenCalledWith({
                procedureId,
            });
            expect(toast.success).toHaveBeenCalledWith(createdText);
        });

        it("deletes a complaint and stays on the page when no redirect is requested", async () => {
            // Arrange
            deleteProcedureComplaintActionMock.mockResolvedValue(success());
            const { result } = renderComplaintActions();

            // Act
            act(() => {
                result.current.deleteComplaint(procedureComplaintId);
            });

            // Assert
            await waitFor(() =>
                expect(toast.success).toHaveBeenCalledWith(deletedText),
            );
            expect(deleteProcedureComplaintActionMock).toHaveBeenCalledWith({
                procedureComplaintId,
            });
            expect(pushMock).not.toHaveBeenCalled();
        });

        it("deletes a complaint and returns to the complaint list when asked to", async () => {
            // Arrange
            deleteProcedureComplaintActionMock.mockResolvedValue(success());
            const { result } = renderComplaintActions();

            // Act
            act(() => {
                result.current.deleteComplaint(procedureComplaintId, {
                    redirectToList: true,
                });
            });

            // Assert
            await waitFor(() =>
                expect(pushMock).toHaveBeenCalledWith(`${basePath}/complaints`),
            );
        });

        it("shows the translated error and stays put when the complaint cannot be created", async () => {
            // Arrange
            createProcedureComplaintActionMock.mockResolvedValue(
                failure({
                    kind: failureKind.notFound,
                    messageKeyword: str.procedures.errors.notFound,
                }),
            );
            const { result } = renderComplaintActions();

            // Act
            act(() => {
                result.current.createComplaint();
            });

            // Assert
            await waitFor(() =>
                expect(toast.error).toHaveBeenCalledWith(notFoundText),
            );
            expect(pushMock).not.toHaveBeenCalled();
        });

        it("shows the translated error and keeps the redirect when the complaint cannot be deleted", async () => {
            // Arrange
            deleteProcedureComplaintActionMock.mockResolvedValue(
                failure({
                    kind: failureKind.notFound,
                    messageKeyword: str.procedures.errors.notFound,
                }),
            );
            const { result } = renderComplaintActions();

            // Act
            act(() => {
                result.current.deleteComplaint(procedureComplaintId, {
                    redirectToList: true,
                });
            });

            // Assert
            await waitFor(() =>
                expect(toast.error).toHaveBeenCalledWith(notFoundText),
            );
            expect(toast.success).not.toHaveBeenCalled();
            expect(pushMock).not.toHaveBeenCalled();
        });
    });
});
