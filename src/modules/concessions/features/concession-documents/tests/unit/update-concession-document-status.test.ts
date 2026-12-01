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
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import type { Concession } from "../../../concession";
import * as ensureConcessionDocuments from "../../application/ensure-concession-documents-editable/ensure-concession-documents-editable";
import { updateConcessionDocumentStatus } from "../../application/update-concession-document-status/update-concession-document-status";
import {
    ConcessionDocument,
    type ConcessionDocumentProps,
} from "../../domain/concession-document";
import { ConcessionDocumentStatus } from "../../domain/concession-document-status";
import { ConcessionDocumentType } from "../../domain/concession-document-type";
import { concessionDocumentRepository } from "../../infrastructure/concession-document-repository";

let findLockedDocumentMock: MockInstance<
    typeof ensureConcessionDocuments.findConcessionDocumentEditableUnderLock
>;
let countActiveMock: MockInstance<
    typeof concessionDocumentRepository.countActiveByConcessionAndType
>;
let saveMock: MockInstance<typeof concessionDocumentRepository.save>;

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const originalConcession = {
    id: concessionId,
    law: ConcessionLaw.Zk,
    isAmendment: false,
} as Concession;

function buildDocument(
    overrides: Partial<ConcessionDocumentProps> & {
        readonly type: ConcessionDocumentType;
    },
): ConcessionDocument {
    return new ConcessionDocument({
        id: "019ee082-2000-7000-a92b-02af505a2bb6",
        concessionId,
        description: "Документ",
        isPublic: true,
        status: ConcessionDocumentStatus.Active,
        sourceConcessionDocumentId: null,
        entries: [],
        ...overrides,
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
    findLockedDocumentMock = vi.spyOn(
        ensureConcessionDocuments,
        "findConcessionDocumentEditableUnderLock",
    );
    countActiveMock = vi.spyOn(
        concessionDocumentRepository,
        "countActiveByConcessionAndType",
    );
    saveMock = vi
        .spyOn(concessionDocumentRepository, "save")
        .mockResolvedValue(undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("updateConcessionDocumentStatus", () => {
    describe("success", () => {
        it("deletes the reloaded required document while another active document of its type remains", async () => {
            // Arrange
            const contractDocument = buildDocument({
                type: ConcessionDocumentType.ContractOriginal,
            });
            const lockedContractDocument = buildDocument({
                type: ConcessionDocumentType.ContractOriginal,
            });
            findLockedDocumentMock.mockResolvedValue(
                success(lockedContractDocument),
            );
            countActiveMock.mockResolvedValue(2);

            // Act
            const result = await updateConcessionDocumentStatus({
                concession: originalConcession,
                concessionDocument: contractDocument,
            });

            // Assert
            expectSuccessResult(result);
            expect(findLockedDocumentMock).toHaveBeenCalledWith(
                contractDocument,
            );
            expect(countActiveMock).toHaveBeenCalledWith(
                concessionId,
                ConcessionDocumentType.ContractOriginal,
                { excludeCopiedFromOriginal: false },
            );
            expect(lockedContractDocument.isDeleted).toBe(true);
            expect(contractDocument.isDeleted).toBe(false);
            expect(saveMock).toHaveBeenCalledWith(lockedContractDocument);
        });
    });

    describe("failure", () => {
        it("refuses to delete the last active required document, counted under the concession's lock", async () => {
            // Arrange
            const contractDocument = buildDocument({
                type: ConcessionDocumentType.ContractOriginal,
            });
            const lockedContractDocument = buildDocument({
                type: ConcessionDocumentType.ContractOriginal,
            });
            findLockedDocumentMock.mockResolvedValue(
                success(lockedContractDocument),
            );
            countActiveMock.mockResolvedValue(1);

            // Act
            const result = await updateConcessionDocumentStatus({
                concession: originalConcession,
                concessionDocument: contractDocument,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(
                findLockedDocumentMock.mock.invocationCallOrder[0],
            ).toBeLessThan(countActiveMock.mock.invocationCallOrder[0] ?? 0);
            expect(lockedContractDocument.isDeleted).toBe(false);
            expect(saveMock).not.toHaveBeenCalled();
        });

        it("returns the failure of the check re-run under the concession's lock without counting or saving", async () => {
            // Arrange
            const contractDocument = buildDocument({
                type: ConcessionDocumentType.ContractOriginal,
            });
            const lockedByAmendment = failure({
                kind: failureKind.state,
                messageKeyword: "documentsLockedByAmendment",
            });
            findLockedDocumentMock.mockResolvedValue(lockedByAmendment);

            // Act
            const result = await updateConcessionDocumentStatus({
                concession: originalConcession,
                concessionDocument: contractDocument,
            });

            // Assert
            expect(result).toBe(lockedByAmendment);
            expect(countActiveMock).not.toHaveBeenCalled();
            expect(saveMock).not.toHaveBeenCalled();
        });

        it("returns the delete failure without saving when the document is already deleted", async () => {
            // Arrange
            const annexDocument = buildDocument({
                type: ConcessionDocumentType.ContractAnnex,
            });
            const deletedAnnex = buildDocument({
                type: ConcessionDocumentType.ContractAnnex,
                status: ConcessionDocumentStatus.Deleted,
            });
            findLockedDocumentMock.mockResolvedValue(success(deletedAnnex));

            // Act
            const result = await updateConcessionDocumentStatus({
                concession: originalConcession,
                concessionDocument: annexDocument,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(saveMock).not.toHaveBeenCalled();
        });
    });
});
