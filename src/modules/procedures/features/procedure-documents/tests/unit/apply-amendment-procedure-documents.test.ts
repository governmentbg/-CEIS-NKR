import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ProcedureDocument } from "../../domain/procedure-document";
import { ProcedureDocumentStatus } from "../../domain/procedure-document-status";
import { ProcedureDocumentType } from "../../domain/procedure-document-type";

const {
    deleteByIdMock,
    deleteByProcedureIdMock,
    findAllByProcedureIdMock,
    reassignToProcedureMock,
    saveMock,
} = vi.hoisted(() => ({
    deleteByIdMock: vi.fn(),
    deleteByProcedureIdMock: vi.fn(),
    findAllByProcedureIdMock: vi.fn(),
    reassignToProcedureMock: vi.fn(),
    saveMock: vi.fn(),
}));

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        deleteById: deleteByIdMock,
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));

vi.mock("../../infrastructure/procedure-document-repository", () => ({
    procedureDocumentRepository: {
        deleteByProcedureId: deleteByProcedureIdMock,
        findAllByProcedureId: findAllByProcedureIdMock,
        reassignToProcedure: reassignToProcedureMock,
        save: saveMock,
    },
}));

import {
    buildAmendmentProcedureDocumentMerge,
    saveAmendmentProcedureDocumentMerge,
} from "../../application/apply-amendment-procedure-documents/apply-amendment-procedure-documents";

const originalProcedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const amendmentProcedureId = "019ee082-1de6-7000-a92b-01af505a2bb7";

function buildDocument(
    procedureId: string,
    type: ProcedureDocumentType = ProcedureDocumentType.AmendedDocumentation,
): ProcedureDocument {
    const result = ProcedureDocument.create({
        procedureId,
        type,
        description: "Documentation",
        documentId: createUuid(),
    });
    expectSuccessResult(result);

    return result.value;
}

function buildAmendmentCopy(original: ProcedureDocument): ProcedureDocument {
    const result = original.copyForAmendment(amendmentProcedureId);
    expectSuccessResult(result);

    return result.value;
}

function givenDocuments(
    amendmentDocuments: readonly ProcedureDocument[],
    originalDocuments: readonly ProcedureDocument[],
): void {
    findAllByProcedureIdMock.mockImplementation((procedureId: string) =>
        Promise.resolve(
            procedureId === amendmentProcedureId
                ? amendmentDocuments
                : originalDocuments,
        ),
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    saveMock.mockResolvedValue(undefined);
    reassignToProcedureMock.mockResolvedValue(undefined);
    deleteByProcedureIdMock.mockResolvedValue([]);
    deleteByIdMock.mockResolvedValue(undefined);
});

describe("buildAmendmentProcedureDocumentMerge", () => {
    describe("success", () => {
        it("applies each amendment copy to its original and collects the documents added inside the amendment", async () => {
            // Arrange
            const updatedDescription = "Updated documentation";
            const original = buildDocument(originalProcedureId);
            const copy = buildAmendmentCopy(original);
            copy.updateDescription(updatedDescription);
            const addedDocument = buildDocument(amendmentProcedureId);
            givenDocuments([copy, addedDocument], [original]);

            // Act
            const result = await buildAmendmentProcedureDocumentMerge({
                amendmentProcedureId,
                originalProcedureId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.updatedOriginals).toEqual([original]);
            expect(result.value.newDocumentIds).toEqual([addedDocument.id]);
            expect(original.description).toBe(updatedDescription);
        });

        it("skips a document added inside the amendment and deleted again", async () => {
            // Arrange
            const addedDocument = buildDocument(amendmentProcedureId);
            addedDocument.delete();
            givenDocuments([addedDocument], []);

            // Act
            const result = await buildAmendmentProcedureDocumentMerge({
                amendmentProcedureId,
                originalProcedureId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.newDocumentIds).toEqual([]);
        });
    });

    describe("failure", () => {
        it("reports not found for an amendment copy whose original no longer exists", async () => {
            // Arrange
            const copy = buildAmendmentCopy(buildDocument(originalProcedureId));
            givenDocuments([copy], []);

            // Act
            const result = await buildAmendmentProcedureDocumentMerge({
                amendmentProcedureId,
                originalProcedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.procedureDocumentNotFound,
            );
        });

        it("returns the apply failure of an amendment copy whose version the original no longer holds", async () => {
            // Arrange
            const original = buildDocument(originalProcedureId);
            const copy = buildAmendmentCopy(original);
            const originalWithoutVersions = new ProcedureDocument({
                id: original.id,
                procedureId: originalProcedureId,
                type: original.type,
                description: original.description,
                isPublic: original.isPublic,
                status: ProcedureDocumentStatus.Active,
                sourceProcedureDocumentId: null,
                entries: [],
            });
            givenDocuments([copy], [originalWithoutVersions]);

            // Act
            const result = await buildAmendmentProcedureDocumentMerge({
                amendmentProcedureId,
                originalProcedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.procedureDocumentEntryNotFound,
            );
        });

        it("rejects an amendment that strips the last active document of a required type", async () => {
            // Arrange
            const original = buildDocument(
                originalProcedureId,
                ProcedureDocumentType.ConcessionJustification,
            );
            const deletedCopy = buildAmendmentCopy(original);
            deletedCopy.delete();
            givenDocuments([deletedCopy], [original]);

            // Act
            const result = await buildAmendmentProcedureDocumentMerge({
                amendmentProcedureId,
                originalProcedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors
                    .procedureDocumentLastRequiredCannotBeDeleted,
            );
        });
    });
});

describe("saveAmendmentProcedureDocumentMerge", () => {
    describe("success", () => {
        it("deletes the blobs of the amendment copies no remaining entry references", async () => {
            // Arrange
            const merge = { updatedOriginals: [], newDocumentIds: ["new-1"] };
            deleteByProcedureIdMock.mockResolvedValue(["blob-1", "blob-2"]);

            // Act
            await saveAmendmentProcedureDocumentMerge({
                merge,
                amendmentProcedureId,
                originalProcedureId,
            });

            // Assert
            expect(reassignToProcedureMock).toHaveBeenCalledWith(
                "new-1",
                originalProcedureId,
            );
            expect(deleteByProcedureIdMock).toHaveBeenCalledWith(
                amendmentProcedureId,
            );
            expect(deleteByIdMock.mock.calls).toEqual([["blob-1"], ["blob-2"]]);
        });
    });
});
