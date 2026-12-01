import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { canManageProcedureMock, exportComparisonPdfMock } = vi.hoisted(() => ({
    canManageProcedureMock: vi.fn(),
    exportComparisonPdfMock: vi.fn(),
}));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageProcedure: canManageProcedureMock,
    },
}));
vi.mock(
    "../../application/export-procedure-amendment-comparison-pdf/export-procedure-amendment-comparison-pdf",
    () => ({ exportProcedureAmendmentComparisonPdf: exportComparisonPdfMock }),
);

const { exportProcedureAmendmentComparisonPdfAction } = await import(
    "../../application/export-procedure-amendment-comparison-pdf/export-procedure-amendment-comparison-pdf.action"
);

const procedureId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
});

describe("exportProcedureAmendmentComparisonPdfAction", () => {
    describe("failure", () => {
        it("rejects a malformed procedure id before authorizing the caller", async () => {
            // Act
            const result = await exportProcedureAmendmentComparisonPdfAction({
                procedureId: "not-a-uuid",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureId"]],
            });
            expect(canManageProcedureMock).not.toHaveBeenCalled();
            expect(exportComparisonPdfMock).not.toHaveBeenCalled();
        });
    });

    describe("success", () => {
        it("authorizes the caller and returns the exported comparison", async () => {
            // Arrange
            const exported = {
                fileName: "Coastal parking.pdf",
                contentBase64: "JVBERi0=",
            };
            exportComparisonPdfMock.mockResolvedValue(success(exported));

            // Act
            const result = await exportProcedureAmendmentComparisonPdfAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual(exported);
            expect(canManageProcedureMock).toHaveBeenCalledWith(procedureId);
            expect(exportComparisonPdfMock).toHaveBeenCalledWith(procedureId);
        });
    });
});
