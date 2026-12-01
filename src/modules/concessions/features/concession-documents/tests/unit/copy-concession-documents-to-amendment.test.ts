import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { buildAmendmentConcessionDocumentCopies } from "../../application/copy-concession-documents-to-amendment/copy-concession-documents-to-amendment";
import { ConcessionDocument } from "../../domain/concession-document";
import { ConcessionDocumentStatus } from "../../domain/concession-document-status";
import { ConcessionDocumentType } from "../../domain/concession-document-type";
import { concessionDocumentRepository } from "../../infrastructure/concession-document-repository";

let findAllActiveMock: MockInstance<
    typeof concessionDocumentRepository.findAllActiveByConcessionId
>;

const sourceConcessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const amendmentConcessionId = "019ee082-5000-7000-a92b-05af505a2bb6";
const contractDocumentId = "019ee082-2000-7000-a92b-02af505a2bb6";
const terminationDocumentId = "019ee082-6000-7000-a92b-06af505a2bb6";
const entryId = "019ee082-3000-7000-a92b-03af505a2bb6";
const entryFileId = "019ee082-4000-7000-a92b-04af505a2bb6";

function sourceDocument(
    id: string,
    type: ConcessionDocumentType,
    withActiveEntry: boolean,
): ConcessionDocument {
    return new ConcessionDocument({
        id,
        concessionId: sourceConcessionId,
        type,
        description: "Документ",
        isPublic: true,
        status: ConcessionDocumentStatus.Active,
        sourceConcessionDocumentId: null,
        entries: withActiveEntry
            ? [
                  {
                      id: entryId,
                      concessionDocumentId: id,
                      documentId: entryFileId,
                      activeUntil: null,
                      isPublic: true,
                      sourceConcessionDocumentEntryId: null,
                  },
              ]
            : [],
    });
}

beforeEach(() => {
    findAllActiveMock = vi.spyOn(
        concessionDocumentRepository,
        "findAllActiveByConcessionId",
    );
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("buildAmendmentConcessionDocumentCopies", () => {
    describe("success", () => {
        it("copies every source document except termination documents into the amendment", async () => {
            // Arrange
            findAllActiveMock.mockResolvedValue([
                sourceDocument(
                    contractDocumentId,
                    ConcessionDocumentType.ContractOriginal,
                    true,
                ),
                sourceDocument(
                    terminationDocumentId,
                    ConcessionDocumentType.TerminationAct,
                    true,
                ),
            ]);

            // Act
            const result = await buildAmendmentConcessionDocumentCopies({
                sourceConcessionId,
                amendmentConcessionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.documents).toHaveLength(1);
            const [contractCopy] = result.value.documents;
            expect(contractCopy?.type).toBe(
                ConcessionDocumentType.ContractOriginal,
            );
            expect(contractCopy?.concessionId).toBe(amendmentConcessionId);
            expect(contractCopy?.sourceConcessionDocumentId).toBe(
                contractDocumentId,
            );
            expect(contractCopy?.activeEntry?.documentId).toBe(entryFileId);
        });
    });

    describe("failure", () => {
        it("returns the copy failure of a source document that cannot be copied", async () => {
            // Arrange
            findAllActiveMock.mockResolvedValue([
                sourceDocument(
                    contractDocumentId,
                    ConcessionDocumentType.ContractOriginal,
                    false,
                ),
            ]);

            // Act
            const result = await buildAmendmentConcessionDocumentCopies({
                sourceConcessionId,
                amendmentConcessionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});
