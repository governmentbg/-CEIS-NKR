import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import * as applicationLog from "@/building-blocks/application-log";
import { type Document, documentService } from "@/building-blocks/document";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { closeProcedureBatchUseCase } from "../../application/close-procedure-batch/close-procedure-batch";
import { ProcedureBatch } from "../../domain/procedure-batch";
import { ProcedureBatchStatus } from "../../domain/procedure-batch-status";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureBatchReadOnlyRepository } from "../../infrastructure/procedure-batch-read-only-repository";
import { procedureBatchRepository } from "../../infrastructure/procedure-batch-repository";

const writeLogMock = vi.fn();
let findBatchMock: MockInstance<
    typeof procedureBatchRepository.findByIdForUpdate
>;
let updateBatchMock: MockInstance<typeof procedureBatchRepository.update>;
let findStatusesMock: MockInstance<
    typeof procedureBatchReadOnlyRepository.findProcedureStatuses
>;
let validateForAttachMock: MockInstance<
    typeof documentService.validateForAttach
>;
let deleteDocumentMock: MockInstance<typeof documentService.deleteById>;

const batchId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const closingDocumentId = "019ee082-1de6-7000-a92b-01af505a2bb7";
const uploadedDocumentId = "019ee082-1de6-7000-a92b-01af505a2bb8";
const closedOn = new Date("2026-06-30T00:00:00.000Z");

function buildBatch(previousDocumentId: string | null = null): ProcedureBatch {
    return new ProcedureBatch({
        id: batchId,
        publicationNumber: "1127-371/11.07.2025",
        concedentOrganizationId: "019ee082-1de6-7000-a92b-01af505a2bb9",
        status: ProcedureBatchStatus.Open,
        closingDocumentId: previousDocumentId,
        closedOn: null,
        closingReminderSentAt: null,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(
        applicationLog,
        "prepareCurrentUserOperationLog",
    ).mockResolvedValue(writeLogMock);
    vi.spyOn(database, "executeInTransactionForResult").mockImplementation(
        async (operation) => operation(),
    );
    findBatchMock = vi
        .spyOn(procedureBatchRepository, "findByIdForUpdate")
        .mockResolvedValue(buildBatch());
    updateBatchMock = vi
        .spyOn(procedureBatchRepository, "update")
        .mockResolvedValue(undefined as never);
    findStatusesMock = vi
        .spyOn(procedureBatchReadOnlyRepository, "findProcedureStatuses")
        .mockResolvedValue([ProcedureStatus.Completed]);
    validateForAttachMock = vi
        .spyOn(documentService, "validateForAttach")
        .mockResolvedValue(success({} as Document));
    deleteDocumentMock = vi
        .spyOn(documentService, "deleteById")
        .mockResolvedValue(undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("closeProcedureBatchUseCase", () => {
    describe("success", () => {
        it("attaches the closing document, closes the batch and logs the closure", async () => {
            // Arrange
            const batch = buildBatch();
            findBatchMock.mockResolvedValue(batch);

            // Act
            const result = await closeProcedureBatchUseCase({
                batchId,
                closingDocumentId,
                closedOn,
            });

            // Assert
            expectSuccessResult(result);
            expect(validateForAttachMock).toHaveBeenCalledWith({
                documentId: closingDocumentId,
                scopeId: batchId,
            });
            expect(batch.status).toBe(ProcedureBatchStatus.Closed);
            expect(batch.closingDocumentId).toBe(closingDocumentId);
            expect(batch.closedOn).toEqual(closedOn);
            expect(updateBatchMock).toHaveBeenCalledWith(batch);
            expect(deleteDocumentMock).not.toHaveBeenCalled();
            expect(writeLogMock).toHaveBeenCalledWith({
                batchId,
                documentId: closingDocumentId,
            });
        });

        it("deletes a document uploaded before the report replaced it", async () => {
            // Arrange
            const batch = buildBatch(uploadedDocumentId);
            findBatchMock.mockResolvedValue(batch);

            // Act
            const result = await closeProcedureBatchUseCase({
                batchId,
                closingDocumentId,
                closedOn,
            });

            // Assert
            expectSuccessResult(result);
            expect(batch.closingDocumentId).toBe(closingDocumentId);
            expect(deleteDocumentMock).toHaveBeenCalledWith(uploadedDocumentId);
        });
    });

    describe("failure", () => {
        it("returns the document failure for a document scoped to another batch", async () => {
            // Arrange
            const invalidDocument = failure({
                kind: failureKind.state,
                messageKeyword: "invalidDocument",
            });
            validateForAttachMock.mockResolvedValue(invalidDocument);

            // Act
            const result = await closeProcedureBatchUseCase({
                batchId,
                closingDocumentId,
                closedOn,
            });

            // Assert
            expect(result).toBe(invalidDocument);
            expect(updateBatchMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it("refuses a batch with a procedure that has not ended", async () => {
            // Arrange
            findStatusesMock.mockResolvedValue([ProcedureStatus.Open]);

            // Act
            const result = await closeProcedureBatchUseCase({
                batchId,
                closingDocumentId,
                closedOn,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(updateBatchMock).not.toHaveBeenCalled();
            expect(deleteDocumentMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure when the batch does not exist", async () => {
            // Arrange
            findBatchMock.mockResolvedValue(null);

            // Act
            const result = await closeProcedureBatchUseCase({
                batchId,
                closingDocumentId,
                closedOn,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});
