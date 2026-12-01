import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { failure, failureKind, success } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import type { Concession } from "../../../concession";
import * as ensureConcessionDocuments from "../../application/ensure-concession-documents-editable/ensure-concession-documents-editable";
import { updateConcessionDocumentCurrentVersion } from "../../application/update-concession-document-current-version/update-concession-document-current-version";
import { ConcessionDocument } from "../../domain/concession-document";
import { ConcessionDocumentStatus } from "../../domain/concession-document-status";
import { ConcessionDocumentType } from "../../domain/concession-document-type";
import { concessionDocumentRepository } from "../../infrastructure/concession-document-repository";

let ensureEditableMock: MockInstance<
    typeof ensureConcessionDocuments.ensureConcessionDocumentsEditable
>;
let findLockedDocumentMock: MockInstance<
    typeof ensureConcessionDocuments.findConcessionDocumentEditableUnderLock
>;
let saveMock: MockInstance<typeof concessionDocumentRepository.save>;

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concession = { id: concessionId } as Concession;
const documentId = "019ee082-4000-7000-a92b-04af505a2bb6";

function buildConcessionDocument(status: ConcessionDocumentStatus) {
    return new ConcessionDocument({
        id: "019ee082-2000-7000-a92b-02af505a2bb6",
        concessionId,
        type: ConcessionDocumentType.ContractOriginal,
        description: "Концесионен договор",
        isPublic: true,
        status,
        sourceConcessionDocumentId: null,
        entries: [],
    });
}

beforeEach(() => {
    vi.spyOn(database, "executeInTransactionForResult").mockImplementation(
        async (operation) => operation(),
    );
    ensureEditableMock = vi
        .spyOn(ensureConcessionDocuments, "ensureConcessionDocumentsEditable")
        .mockResolvedValue(success());
    findLockedDocumentMock = vi.spyOn(
        ensureConcessionDocuments,
        "findConcessionDocumentEditableUnderLock",
    );
    saveMock = vi
        .spyOn(concessionDocumentRepository, "save")
        .mockResolvedValue(undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("updateConcessionDocumentCurrentVersion", () => {
    describe("success", () => {
        it("adds the version to the document reloaded under the concession's lock and saves it", async () => {
            // Arrange
            const concessionDocument = buildConcessionDocument(
                ConcessionDocumentStatus.Active,
            );
            const lockedDocument = buildConcessionDocument(
                ConcessionDocumentStatus.Active,
            );
            findLockedDocumentMock.mockResolvedValue(success(lockedDocument));

            // Act
            const result = await updateConcessionDocumentCurrentVersion({
                concession,
                concessionDocument,
                documentId,
            });

            // Assert
            expectSuccessResult(result);
            expect(findLockedDocumentMock).toHaveBeenCalledWith(
                concessionDocument,
            );
            expect(lockedDocument.activeEntry?.documentId).toBe(documentId);
            expect(concessionDocument.entries).toHaveLength(0);
            expect(saveMock).toHaveBeenCalledWith(lockedDocument);
        });
    });

    describe("failure", () => {
        it("returns the editability failure without taking the lock", async () => {
            // Arrange
            const concessionDocument = buildConcessionDocument(
                ConcessionDocumentStatus.Active,
            );
            const notEditable = failure({
                kind: failureKind.state,
                messageKeyword: "documentsNotEditable",
            });
            ensureEditableMock.mockResolvedValue(notEditable);

            // Act
            const result = await updateConcessionDocumentCurrentVersion({
                concession,
                concessionDocument,
                documentId,
            });

            // Assert
            expect(result).toBe(notEditable);
            expect(findLockedDocumentMock).not.toHaveBeenCalled();
            expect(saveMock).not.toHaveBeenCalled();
        });

        it("returns the failure of the check re-run under the concession's lock without saving", async () => {
            // Arrange
            const concessionDocument = buildConcessionDocument(
                ConcessionDocumentStatus.Active,
            );
            const lockedByAmendment = failure({
                kind: failureKind.state,
                messageKeyword: "documentsLockedByAmendment",
            });
            findLockedDocumentMock.mockResolvedValue(lockedByAmendment);

            // Act
            const result = await updateConcessionDocumentCurrentVersion({
                concession,
                concessionDocument,
                documentId,
            });

            // Assert
            expect(result).toBe(lockedByAmendment);
            expect(saveMock).not.toHaveBeenCalled();
        });

        it("returns the state failure without saving when the document was deleted before the lock was taken", async () => {
            // Arrange
            const concessionDocument = buildConcessionDocument(
                ConcessionDocumentStatus.Active,
            );
            const lockedDocument = buildConcessionDocument(
                ConcessionDocumentStatus.Deleted,
            );
            findLockedDocumentMock.mockResolvedValue(success(lockedDocument));

            // Act
            const result = await updateConcessionDocumentCurrentVersion({
                concession,
                concessionDocument,
                documentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(lockedDocument.entries).toHaveLength(0);
            expect(saveMock).not.toHaveBeenCalled();
        });
    });
});
