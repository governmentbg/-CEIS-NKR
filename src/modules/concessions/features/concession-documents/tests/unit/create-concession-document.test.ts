import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { failureKind, success } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import { expectFailureResult } from "@/tests/default-assertions";
import type { Concession } from "../../../concession";
import { createConcessionDocument } from "../../application/create-concession-document/create-concession-document";
import * as ensureConcessionDocuments from "../../application/ensure-concession-documents-editable/ensure-concession-documents-editable";
import { ConcessionDocument } from "../../domain/concession-document";
import { ConcessionDocumentStatus } from "../../domain/concession-document-status";
import { ConcessionDocumentType } from "../../domain/concession-document-type";
import { concessionDocumentRepository } from "../../infrastructure/concession-document-repository";

let findActiveMock: MockInstance<
    typeof concessionDocumentRepository.findActiveByConcessionAndType
>;
let saveMock: MockInstance<typeof concessionDocumentRepository.save>;

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const originalConcession = {
    id: concessionId,
    law: ConcessionLaw.Zk,
    isAmendment: false,
} as Concession;
const documentId = "019ee082-4000-7000-a92b-04af505a2bb6";
const existingDocumentId = "019ee082-2000-7000-a92b-02af505a2bb6";
const existingEntryId = "019ee082-3000-7000-a92b-03af505a2bb6";
const existingFileId = "019ee082-5000-7000-a92b-05af505a2bb6";
const description = "Актуален договор";

function existingContract(): ConcessionDocument {
    return new ConcessionDocument({
        id: existingDocumentId,
        concessionId,
        type: ConcessionDocumentType.ContractOriginal,
        description: "Предишен договор",
        isPublic: true,
        status: ConcessionDocumentStatus.Active,
        sourceConcessionDocumentId: null,
        entries: [
            {
                id: existingEntryId,
                concessionDocumentId: existingDocumentId,
                documentId: existingFileId,
                activeUntil: null,
                isPublic: true,
                sourceConcessionDocumentEntryId: null,
            },
        ],
    });
}

beforeEach(() => {
    vi.spyOn(database, "executeInTransactionForResult").mockImplementation(
        async (operation) => operation(),
    );
    vi.spyOn(
        ensureConcessionDocuments,
        "ensureConcessionDocumentsEditable",
    ).mockResolvedValue(success());
    vi.spyOn(
        ensureConcessionDocuments,
        "ensureConcessionDocumentsEditableUnderLock",
    ).mockResolvedValue(success());
    findActiveMock = vi.spyOn(
        concessionDocumentRepository,
        "findActiveByConcessionAndType",
    );
    saveMock = vi
        .spyOn(concessionDocumentRepository, "save")
        .mockResolvedValue(undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("createConcessionDocument", () => {
    describe("failure", () => {
        it("returns the creation failure without saving when a new document cannot be created", async () => {
            // Arrange
            const blankDescription = "   ";
            findActiveMock.mockResolvedValue(null);

            // Act
            const result = await createConcessionDocument({
                concession: originalConcession,
                documentId,
                type: ConcessionDocumentType.ContractOriginal,
                description: blankDescription,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["description"]],
            });
            expect(saveMock).not.toHaveBeenCalled();
        });

        it("returns the description failure of the existing document without saving", async () => {
            // Arrange
            const existing = existingContract();
            const blankDescription = "   ";
            findActiveMock.mockResolvedValue(existing);

            // Act
            const result = await createConcessionDocument({
                concession: originalConcession,
                documentId,
                type: ConcessionDocumentType.ContractOriginal,
                description: blankDescription,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["description"]],
            });
            expect(existing.entries).toHaveLength(1);
            expect(saveMock).not.toHaveBeenCalled();
        });

        it("returns the version failure of the existing document without saving", async () => {
            // Arrange
            const existing = existingContract();
            const invalidDocumentId = "not-a-uuid";
            findActiveMock.mockResolvedValue(existing);

            // Act
            const result = await createConcessionDocument({
                concession: originalConcession,
                documentId: invalidDocumentId,
                type: ConcessionDocumentType.ContractOriginal,
                description,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(existing.entries).toHaveLength(1);
            expect(saveMock).not.toHaveBeenCalled();
        });
    });
});
