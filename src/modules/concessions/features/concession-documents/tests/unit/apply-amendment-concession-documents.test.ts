import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { documentService } from "@/building-blocks/document";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { failureKind } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    buildAmendmentConcessionDocumentMerge,
    saveAmendmentConcessionDocumentMerge,
} from "../../application/apply-amendment-concession-documents/apply-amendment-concession-documents";
import {
    ConcessionDocument,
    type ConcessionDocumentProps,
} from "../../domain/concession-document";
import { ConcessionDocumentStatus } from "../../domain/concession-document-status";
import { ConcessionDocumentType } from "../../domain/concession-document-type";
import { concessionDocumentRepository } from "../../infrastructure/concession-document-repository";

let findAllByConcessionIdMock: MockInstance<
    typeof concessionDocumentRepository.findAllByConcessionId
>;
let saveMock: MockInstance<typeof concessionDocumentRepository.save>;
let reassignMock: MockInstance<
    typeof concessionDocumentRepository.reassignToConcession
>;
let deleteByConcessionIdMock: MockInstance<
    typeof concessionDocumentRepository.deleteByConcessionId
>;
let deleteByIdMock: MockInstance<typeof documentService.deleteById>;

const originalConcessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const amendmentConcessionId = "019ee082-5000-7000-a92b-05af505a2bb6";
const originalDocumentId = "019ee082-2000-7000-a92b-02af505a2bb6";
const newDocumentId = "019ee082-7000-7000-a92b-07af505a2bb6";
const copiedDocumentId = "019ee082-8000-7000-a92b-08af505a2bb6";

function buildDocument(
    overrides: Partial<ConcessionDocumentProps> & { readonly id: string },
): ConcessionDocument {
    return new ConcessionDocument({
        concessionId: originalConcessionId,
        type: ConcessionDocumentType.ContractAnnex,
        description: "Original description",
        isPublic: true,
        status: ConcessionDocumentStatus.Active,
        sourceConcessionDocumentId: null,
        entries: [],
        ...overrides,
    });
}

beforeEach(() => {
    vi.spyOn(database, "executeInTransaction").mockImplementation(
        async (operation) => operation(),
    );
    findAllByConcessionIdMock = vi.spyOn(
        concessionDocumentRepository,
        "findAllByConcessionId",
    );
    saveMock = vi
        .spyOn(concessionDocumentRepository, "save")
        .mockResolvedValue(undefined);
    reassignMock = vi
        .spyOn(concessionDocumentRepository, "reassignToConcession")
        .mockResolvedValue(undefined);
    deleteByConcessionIdMock = vi.spyOn(
        concessionDocumentRepository,
        "deleteByConcessionId",
    );
    deleteByIdMock = vi
        .spyOn(documentService, "deleteById")
        .mockResolvedValue(undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("buildAmendmentConcessionDocumentMerge", () => {
    describe("success", () => {
        it("ignores a new amendment document that the amendment deleted", async () => {
            // Arrange
            const deletedNew = buildDocument({
                id: newDocumentId,
                concessionId: amendmentConcessionId,
                type: ConcessionDocumentType.Other,
                status: ConcessionDocumentStatus.Deleted,
            });
            findAllByConcessionIdMock
                .mockResolvedValueOnce([deletedNew])
                .mockResolvedValueOnce([]);

            // Act
            const result = await buildAmendmentConcessionDocumentMerge({
                amendmentConcessionId,
                originalConcessionId,
                law: ConcessionLaw.Zk,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.newDocumentIds).toEqual([]);
        });
    });

    describe("failure", () => {
        it("fails when an amendment copy points at a document the original concession does not hold", async () => {
            // Arrange
            const orphan = buildDocument({
                id: copiedDocumentId,
                concessionId: amendmentConcessionId,
                sourceConcessionDocumentId: originalDocumentId,
            });
            findAllByConcessionIdMock
                .mockResolvedValueOnce([orphan])
                .mockResolvedValueOnce([]);

            // Act
            const result = await buildAmendmentConcessionDocumentMerge({
                amendmentConcessionId,
                originalConcessionId,
                law: ConcessionLaw.Zk,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("returns the failure of applying an amendment copy whose entry has no counterpart on the original", async () => {
            // Arrange
            const original = buildDocument({ id: originalDocumentId });
            const copyWithOrphanEntry = buildDocument({
                id: copiedDocumentId,
                concessionId: amendmentConcessionId,
                sourceConcessionDocumentId: originalDocumentId,
                entries: [
                    {
                        id: "019ee082-a000-7000-a92b-0aaf505a2bb6",
                        concessionDocumentId: copiedDocumentId,
                        documentId: "019ee082-b000-7000-a92b-0baf505a2bb6",
                        activeUntil: null,
                        isPublic: true,
                        sourceConcessionDocumentEntryId:
                            "019ee082-c000-7000-a92b-0caf505a2bb6",
                    },
                ],
            });
            findAllByConcessionIdMock
                .mockResolvedValueOnce([copyWithOrphanEntry])
                .mockResolvedValueOnce([original]);

            // Act
            const result = await buildAmendmentConcessionDocumentMerge({
                amendmentConcessionId,
                originalConcessionId,
                law: ConcessionLaw.Zk,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});

describe("saveAmendmentConcessionDocumentMerge", () => {
    describe("success", () => {
        it("saves the updated originals, reassigns the new documents and deletes the documents the amendment left unreferenced", async () => {
            // Arrange
            const updatedOriginal = buildDocument({ id: originalDocumentId });
            const unreferencedId = "019ee082-9000-7000-a92b-09af505a2bb6";
            deleteByConcessionIdMock.mockResolvedValue([unreferencedId]);

            // Act
            await saveAmendmentConcessionDocumentMerge({
                merge: {
                    updatedOriginals: [updatedOriginal],
                    newDocumentIds: [newDocumentId],
                },
                amendmentConcessionId,
                originalConcessionId,
            });

            // Assert
            expect(saveMock).toHaveBeenCalledWith(updatedOriginal);
            expect(reassignMock).toHaveBeenCalledWith(
                newDocumentId,
                originalConcessionId,
            );
            expect(deleteByConcessionIdMock).toHaveBeenCalledWith(
                amendmentConcessionId,
            );
            expect(deleteByIdMock).toHaveBeenCalledWith(unreferencedId);
        });
    });
});
