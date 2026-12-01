import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import {
    ConcessionDocument,
    type ConcessionDocumentProps,
} from "../../domain/concession-document";
import { ConcessionDocumentStatus } from "../../domain/concession-document-status";
import { ConcessionDocumentType } from "../../domain/concession-document-type";

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const documentId = "019ee082-4000-7000-a92b-04af505a2bb6";
const concessionDocumentId = "019ee082-2000-7000-a92b-02af505a2bb6";
const amendmentConcessionId = "019ee082-5000-7000-a92b-05af505a2bb6";
const entryId = "019ee082-3000-7000-a92b-03af505a2bb6";
const description = "Договор за концесия";

function entryProps(
    overrides: Partial<ConcessionDocumentProps["entries"][number]> = {},
): ConcessionDocumentProps["entries"][number] {
    return {
        id: entryId,
        concessionDocumentId,
        documentId,
        activeUntil: null,
        isPublic: true,
        sourceConcessionDocumentEntryId: null,
        ...overrides,
    };
}

function buildDocument(
    overrides: Partial<ConcessionDocumentProps> = {},
): ConcessionDocument {
    return new ConcessionDocument({
        id: concessionDocumentId,
        concessionId,
        type: ConcessionDocumentType.ContractOriginal,
        description,
        isPublic: true,
        status: ConcessionDocumentStatus.Active,
        sourceConcessionDocumentId: null,
        entries: [entryProps()],
        ...overrides,
    });
}

describe("ConcessionDocument.create", () => {
    describe("failure", () => {
        it("rejects a document type outside the known types", () => {
            // Arrange
            const unknownType = "UNKNOWN_TYPE" as ConcessionDocumentType;

            // Act
            const result = ConcessionDocument.create({
                concessionId,
                law: ConcessionLaw.Zk,
                type: unknownType,
                description,
                documentId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["type"]],
            });
        });

        it("rejects a document id that is not a valid identifier", () => {
            // Arrange
            const invalidDocumentId = "not-a-uuid";

            // Act
            const result = ConcessionDocument.create({
                concessionId,
                law: ConcessionLaw.Zk,
                type: ConcessionDocumentType.ContractOriginal,
                description,
                documentId: invalidDocumentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
        });
    });
});

describe("ConcessionDocument.copyForAmendment", () => {
    describe("failure", () => {
        it("refuses to copy a document without an active entry", () => {
            // Arrange
            const document = buildDocument({ entries: [] });

            // Act
            const result = document.copyForAmendment(amendmentConcessionId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("refuses to copy a document whose active entry is already an amendment copy", () => {
            // Arrange
            const document = buildDocument({
                entries: [
                    entryProps({
                        sourceConcessionDocumentEntryId:
                            "019ee082-6000-7000-a92b-06af505a2bb6",
                    }),
                ],
            });

            // Act
            const result = document.copyForAmendment(amendmentConcessionId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("ConcessionDocument.updateDescription", () => {
    describe("failure", () => {
        it("refuses to change the description of a deleted document", () => {
            // Arrange
            const document = buildDocument({
                status: ConcessionDocumentStatus.Deleted,
            });

            // Act
            const result = document.updateDescription("Нов текст");

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(document.description).toBe(description);
        });

        it("rejects a blank description and keeps the current one", () => {
            // Arrange
            const document = buildDocument();

            // Act
            const result = document.updateDescription("   ");

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["description"]],
            });
            expect(document.description).toBe(description);
        });
    });
});

describe("ConcessionDocument.delete", () => {
    describe("failure", () => {
        it("refuses to delete a document that is already deleted", () => {
            // Arrange
            const document = buildDocument({
                status: ConcessionDocumentStatus.Deleted,
            });

            // Act
            const result = document.delete();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("ConcessionDocument.addVersion", () => {
    describe("failure", () => {
        it("rejects a version whose document id is not a valid identifier", () => {
            // Arrange
            const document = buildDocument();

            // Act
            const result = document.addVersion("not-a-uuid");

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(document.entries).toHaveLength(1);
        });
    });
});
