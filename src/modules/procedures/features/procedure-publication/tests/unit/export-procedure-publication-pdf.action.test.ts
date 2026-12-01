import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import type { Procedure } from "../../../procedure";
import { ProcedurePublicationDocumentVariant } from "../../domain/procedure-publication-document-variant";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";

const {
    canManageProcedureMock,
    loadPublicationForActionMock,
    exportProcedurePublicationPdfMock,
} = vi.hoisted(() => ({
    canManageProcedureMock: vi.fn(),
    loadPublicationForActionMock: vi.fn(),
    exportProcedurePublicationPdfMock: vi.fn(),
}));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageProcedure: canManageProcedureMock,
    },
}));

vi.mock("../../application/load-publication-for-action", () => ({
    loadPublicationForAction: loadPublicationForActionMock,
}));

vi.mock(
    "../../application/export-procedure-publication-pdf/export-procedure-publication-pdf",
    () => ({
        exportProcedurePublicationPdf: exportProcedurePublicationPdfMock,
    }),
);

const { exportProcedurePublicationPdfAction } = await import(
    "../../application/export-procedure-publication-pdf/export-procedure-publication-pdf.action"
);

beforeEach(() => {
    vi.clearAllMocks();
});

describe("exportProcedurePublicationPdfAction", () => {
    describe("success", () => {
        it("authorizes the publication's procedure and returns its exported PDF", async () => {
            // Arrange
            const procedurePublicationId = createUuid();
            const target = {
                procedure: { id: createUuid() } as Procedure,
                publicationFormId: createUuid(),
                kind: ProcedurePublicationKind.ConcessionNotice,
            };
            const exported = success({
                fileName: "notice.pdf",
                contentBase64: "JVBERi0=",
            });
            loadPublicationForActionMock.mockResolvedValue(target);
            exportProcedurePublicationPdfMock.mockResolvedValue(exported);

            // Act
            const result = await exportProcedurePublicationPdfAction({
                procedurePublicationId,
            });

            // Assert
            expect(result).toBe(exported);
            expect(loadPublicationForActionMock).toHaveBeenCalledWith(
                procedurePublicationId,
            );
            expect(canManageProcedureMock).toHaveBeenCalledWith(
                target.procedure,
            );
            expect(exportProcedurePublicationPdfMock).toHaveBeenCalledWith(
                target,
                ProcedurePublicationDocumentVariant.Notice,
            );
        });
    });

    describe("failure", () => {
        it("rejects a malformed procedure publication id before loading it", async () => {
            // Arrange
            const procedurePublicationId = "not-a-uuid";

            // Act
            const result = await exportProcedurePublicationPdfAction({
                procedurePublicationId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedurePublicationId"]],
            });
            expect(loadPublicationForActionMock).not.toHaveBeenCalled();
            expect(exportProcedurePublicationPdfMock).not.toHaveBeenCalled();
        });

        it("reports a publication that no longer resolves to a procedure", async () => {
            // Arrange
            const procedurePublicationId = createUuid();
            loadPublicationForActionMock.mockResolvedValue(null);

            // Act
            const result = await exportProcedurePublicationPdfAction({
                procedurePublicationId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageProcedureMock).not.toHaveBeenCalled();
            expect(exportProcedurePublicationPdfMock).not.toHaveBeenCalled();
        });
    });
});
