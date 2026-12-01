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
import { updateConcessionDocumentDescription } from "../../application/update-concession-document-description/update-concession-document-description";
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
const originalDescription = "Концесионен договор";
const description = "Актуализиран договор";

function buildConcessionDocument(): ConcessionDocument {
    return new ConcessionDocument({
        id: "019ee082-2000-7000-a92b-02af505a2bb6",
        concessionId,
        type: ConcessionDocumentType.ContractOriginal,
        description: originalDescription,
        isPublic: true,
        status: ConcessionDocumentStatus.Active,
        sourceConcessionDocumentId: null,
        entries: [],
    });
}

let lockedDocument: ConcessionDocument;

beforeEach(() => {
    lockedDocument = buildConcessionDocument();
    vi.spyOn(database, "executeInTransactionForResult").mockImplementation(
        async (operation) => operation(),
    );
    ensureEditableMock = vi
        .spyOn(ensureConcessionDocuments, "ensureConcessionDocumentsEditable")
        .mockResolvedValue(success());
    findLockedDocumentMock = vi
        .spyOn(
            ensureConcessionDocuments,
            "findConcessionDocumentEditableUnderLock",
        )
        .mockResolvedValue(success(lockedDocument));
    saveMock = vi
        .spyOn(concessionDocumentRepository, "save")
        .mockResolvedValue(undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("updateConcessionDocumentDescription", () => {
    describe("success", () => {
        it("updates the description on the document reloaded under the concession's lock and saves it", async () => {
            // Arrange
            const concessionDocument = buildConcessionDocument();

            // Act
            const result = await updateConcessionDocumentDescription({
                concession,
                concessionDocument,
                description,
            });

            // Assert
            expectSuccessResult(result);
            expect(findLockedDocumentMock).toHaveBeenCalledWith(
                concessionDocument,
            );
            expect(lockedDocument.description).toBe(description);
            expect(concessionDocument.description).toBe(originalDescription);
            expect(saveMock).toHaveBeenCalledWith(lockedDocument);
        });
    });

    describe("failure", () => {
        it("returns the editability failure without taking the lock", async () => {
            // Arrange
            const concessionDocument = buildConcessionDocument();
            const notEditable = failure({
                kind: failureKind.state,
                messageKeyword: "documentsNotEditable",
            });
            ensureEditableMock.mockResolvedValue(notEditable);

            // Act
            const result = await updateConcessionDocumentDescription({
                concession,
                concessionDocument,
                description,
            });

            // Assert
            expect(result).toBe(notEditable);
            expect(findLockedDocumentMock).not.toHaveBeenCalled();
            expect(saveMock).not.toHaveBeenCalled();
        });

        it("returns the failure of the check re-run under the concession's lock without saving", async () => {
            // Arrange
            const concessionDocument = buildConcessionDocument();
            const lockedByAmendment = failure({
                kind: failureKind.state,
                messageKeyword: "documentsLockedByAmendment",
            });
            findLockedDocumentMock.mockResolvedValue(lockedByAmendment);

            // Act
            const result = await updateConcessionDocumentDescription({
                concession,
                concessionDocument,
                description,
            });

            // Assert
            expect(result).toBe(lockedByAmendment);
            expect(saveMock).not.toHaveBeenCalled();
        });

        it("returns the validation failure without saving when the description is blank", async () => {
            // Arrange
            const concessionDocument = buildConcessionDocument();
            const blankDescription = "   ";

            // Act
            const result = await updateConcessionDocumentDescription({
                concession,
                concessionDocument,
                description: blankDescription,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["description"]],
            });
            expect(lockedDocument.description).toBe(originalDescription);
            expect(saveMock).not.toHaveBeenCalled();
        });

        it("returns the state failure without saving when the document was deleted before the lock was taken", async () => {
            // Arrange
            const concessionDocument = buildConcessionDocument();
            lockedDocument.delete();

            // Act
            const result = await updateConcessionDocumentDescription({
                concession,
                concessionDocument,
                description,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(lockedDocument.isDeleted).toBe(true);
            expect(saveMock).not.toHaveBeenCalled();
        });
    });
});
