import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import { validation } from "@/building-blocks/domain/validation";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import {
    AmendmentDecisionDocument,
    type CreateAmendmentDecisionDocumentInput,
} from "../../domain/amendment-decision-document";
import { AmendmentDecisionDocumentStatus } from "../../domain/amendment-decision-document-status";

const VALID_AMENDMENT_DECISION_ID = "019ee082-2000-7000-a92b-02af505a2bb6";
const VALID_DOCUMENT_ID = "019ee082-3000-7000-a92b-03af505a2bb6";
const VALID_PUBLICATION_DOCUMENT_ID = "019ee082-4000-7000-a92b-04af505a2bb6";

function buildInput(
    overrides: Partial<CreateAmendmentDecisionDocumentInput> = {},
): CreateAmendmentDecisionDocumentInput {
    return {
        amendmentDecisionId: VALID_AMENDMENT_DECISION_ID,
        documentId: VALID_DOCUMENT_ID,
        publicationDocumentId: VALID_PUBLICATION_DOCUMENT_ID,
        ...overrides,
    };
}

describe("AmendmentDecisionDocument.create", () => {
    describe("success", () => {
        it("creates an active document for the given amendment decision", () => {
            // Arrange
            const input = buildInput();

            // Act
            const result = AmendmentDecisionDocument.create(input);

            // Assert
            expectSuccessResult(result);
            const { amendmentDecisionDocument } = result.value;
            expect(amendmentDecisionDocument.amendmentDecisionId).toBe(
                VALID_AMENDMENT_DECISION_ID,
            );
            expect(amendmentDecisionDocument.documentId).toBe(
                VALID_DOCUMENT_ID,
            );
            expect(amendmentDecisionDocument.status).toBe(
                AmendmentDecisionDocumentStatus.Active,
            );
            expect(amendmentDecisionDocument.publicationDocumentId).toBe(
                VALID_PUBLICATION_DOCUMENT_ID,
            );
            expect(amendmentDecisionDocument.id).toMatch(
                /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
            );
        });
    });

    describe("failure", () => {
        it("rejects a non-uuid amendment decision id with a validation error", () => {
            // Arrange
            const input = buildInput({ amendmentDecisionId: "not-a-uuid" });

            // Act
            const result = AmendmentDecisionDocument.create(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["amendmentDecisionId"]],
            });
        });

        it("rejects a non-uuid document id with a validation error", () => {
            // Arrange
            const input = buildInput({ documentId: "not-a-uuid" });

            // Act
            const result = AmendmentDecisionDocument.create(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["documentId"]],
            });
        });

        it("rejects a non-uuid publication document id with a validation error", () => {
            // Arrange
            const input = buildInput({ publicationDocumentId: "not-a-uuid" });

            // Act
            const result = AmendmentDecisionDocument.create(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["publicationDocumentId"]],
            });
        });

        it("rejects a missing publication document id with a validation error", () => {
            // Arrange
            const input = buildInput({ publicationDocumentId: "" });

            // Act
            const result = AmendmentDecisionDocument.create(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["publicationDocumentId"]],
            });
            expect(result.error.issues?.[0]?.messageKeyword).toBe(
                validation.keywords.required,
            );
        });
    });
});

describe("AmendmentDecisionDocument.archive", () => {
    describe("success", () => {
        it("moves an active document to archived", () => {
            // Arrange
            const result = AmendmentDecisionDocument.create(buildInput());
            expectSuccessResult(result);
            const { amendmentDecisionDocument } = result.value;

            // Act
            amendmentDecisionDocument.archive();

            // Assert
            expect(amendmentDecisionDocument.status).toBe(
                AmendmentDecisionDocumentStatus.Archived,
            );
        });
    });
});
