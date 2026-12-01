import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import * as decisionPublicationSnapshot from "../../../../decision-publication-snapshot";
import * as procedure from "../../../procedure";
import { ProcedureBatchStatus } from "../../../procedure";
import { closeProcedureBatchWithReportUseCase } from "../../application/close-procedure-batch-with-report/close-procedure-batch-with-report";
import type {
    ClosingReportSource,
    ProcedureBatchClosingReportScope,
} from "../../application/closing-report-source";
import * as render from "../../application/render-closing-report-pdf";
import { ProcedureBatchClosingReportStatus } from "../../domain/closing-report-options";
import { emptyClosingReportAnswers } from "../../domain/procedure-batch-closing-report";
import { procedureBatchClosingReportRepository } from "../../infrastructure/procedure-batch-closing-report-repository";
import {
    buildReport,
    completedOpenProcedureContext,
    completeOpenProcedureAnswers,
    reportBatchId,
} from "./closing-report-fixtures";

const documentId = "019ee082-1de6-7000-a92b-01af505a2bc4";
const pdfBuffer = Buffer.from("%PDF-report");

const scope: ProcedureBatchClosingReportScope = {
    batch: {
        id: reportBatchId,
        status: ProcedureBatchStatus.Open,
    } as ProcedureBatchClosingReportScope["batch"],
    source: {
        context: completedOpenProcedureContext,
    } as ClosingReportSource,
    isLatestProcedure: true,
};

let findReportMock: MockInstance<
    typeof procedureBatchClosingReportRepository.findByBatchId
>;
let findLockedReportMock: MockInstance<
    typeof procedureBatchClosingReportRepository.findByBatchIdForUpdate
>;
let updateReportMock: MockInstance<
    typeof procedureBatchClosingReportRepository.update
>;
let renderMock: MockInstance<typeof render.renderClosingReportPdf>;
let createDocumentMock: MockInstance<
    typeof documentService.createGeneratedDocument
>;
let closeBatchMock: MockInstance<typeof procedure.closeProcedureBatchUseCase>;
let compensateMock: MockInstance<
    typeof decisionPublicationSnapshot.compensateFailedDocumentPersistence
>;

beforeEach(() => {
    findReportMock = vi
        .spyOn(procedureBatchClosingReportRepository, "findByBatchId")
        .mockResolvedValue(buildReport());
    findLockedReportMock = vi
        .spyOn(procedureBatchClosingReportRepository, "findByBatchIdForUpdate")
        .mockImplementation(async () => buildReport());
    updateReportMock = vi
        .spyOn(procedureBatchClosingReportRepository, "update")
        .mockResolvedValue(undefined);
    renderMock = vi
        .spyOn(render, "renderClosingReportPdf")
        .mockResolvedValue(pdfBuffer);
    createDocumentMock = vi
        .spyOn(documentService, "createGeneratedDocument")
        .mockResolvedValue(success({ documentId }));
    closeBatchMock = vi
        .spyOn(procedure, "closeProcedureBatchUseCase")
        .mockResolvedValue(success());
    compensateMock = vi
        .spyOn(
            decisionPublicationSnapshot,
            "compensateFailedDocumentPersistence",
        )
        .mockResolvedValue(undefined);
    vi.spyOn(database, "executeInTransactionForResult").mockImplementation(
        async (operation) => operation(),
    );
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("closeProcedureBatchWithReportUseCase", () => {
    describe("success", () => {
        it("stores the rendered report as the closing document, submits it and closes the file", async () => {
            // Arrange
            const report = buildReport();
            findReportMock.mockResolvedValue(report);
            const lockedReport = buildReport();
            findLockedReportMock.mockResolvedValue(lockedReport);

            // Act
            const result = await closeProcedureBatchWithReportUseCase(scope);

            // Assert
            expectSuccessResult(result);
            expect(renderMock).toHaveBeenCalledWith(
                scope.source,
                report.answers,
            );
            expect(createDocumentMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    body: pdfBuffer,
                    contentType: "application/pdf",
                    scopeId: reportBatchId,
                }),
            );
            expect(lockedReport.status).toBe(
                ProcedureBatchClosingReportStatus.Submitted,
            );
            expect(updateReportMock).toHaveBeenCalledWith(lockedReport);
            expect(closeBatchMock).toHaveBeenCalledWith({
                batchId: reportBatchId,
                closingDocumentId: documentId,
            });
            expect(compensateMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("refuses a page other than the latest procedure's", async () => {
            // Arrange
            const otherPageScope = { ...scope, isLatestProcedure: false };

            // Act
            const result =
                await closeProcedureBatchWithReportUseCase(otherPageScope);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.closingReportNotEditable,
            );
            expect(createDocumentMock).not.toHaveBeenCalled();
        });

        it("requires a saved report", async () => {
            // Arrange
            findReportMock.mockResolvedValue(null);

            // Act
            const result = await closeProcedureBatchWithReportUseCase(scope);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.closingReportRequired,
            );
            expect(createDocumentMock).not.toHaveBeenCalled();
        });

        it("returns the missing answers of an incomplete report without storing a document", async () => {
            // Arrange
            findReportMock.mockResolvedValue(
                buildReport(emptyClosingReportAnswers),
            );

            // Act
            const result = await closeProcedureBatchWithReportUseCase(scope);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.closingReportIncomplete,
            );
            expect(result.error.issues?.length).toBeGreaterThan(0);
            expect(renderMock).not.toHaveBeenCalled();
            expect(createDocumentMock).not.toHaveBeenCalled();
        });

        it("discards the document when the report changed after it was rendered", async () => {
            // Arrange
            findLockedReportMock.mockResolvedValue(
                buildReport(
                    completeOpenProcedureAnswers,
                    ProcedureBatchClosingReportStatus.Draft,
                    new Date("2026-11-10T11:00:00.000Z"),
                ),
            );

            // Act
            const result = await closeProcedureBatchWithReportUseCase(scope);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.closingReportChanged,
            );
            expect(closeBatchMock).not.toHaveBeenCalled();
            expect(compensateMock).toHaveBeenCalledWith([documentId]);
        });

        it("discards the document when the file cannot be closed", async () => {
            // Arrange
            const notClosable = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.batchNotClosable,
            });
            closeBatchMock.mockResolvedValue(notClosable);

            // Act
            const result = await closeProcedureBatchWithReportUseCase(scope);

            // Assert
            expect(result).toBe(notClosable);
            expect(compensateMock).toHaveBeenCalledWith([documentId]);
        });
    });
});
