import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import { validation } from "@/building-blocks/domain/validation";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import {
    type CreateOpeningDecisionDocumentInput,
    OpeningDecisionDocument,
} from "../../domain/opening-decision-document";
import { OpeningDecisionDocumentStatus } from "../../domain/opening-decision-document-status";
import { OpeningDecisionDocumentType } from "../../domain/opening-decision-document-type";

const VALID_OPENING_DECISION_ID = "019ee082-2000-7000-a92b-02af505a2bb6";
const VALID_DOCUMENT_ID = "019ee082-3000-7000-a92b-03af505a2bb6";
const VALID_PUBLICATION_DOCUMENT_ID = "019ee082-4000-7000-a92b-04af505a2bb6";

function buildInput(
    overrides: Partial<CreateOpeningDecisionDocumentInput> = {},
): CreateOpeningDecisionDocumentInput {
    return {
        openingDecisionId: VALID_OPENING_DECISION_ID,
        type: OpeningDecisionDocumentType.PreliminaryControl,
        documentId: VALID_DOCUMENT_ID,
        publicationDocumentId: VALID_PUBLICATION_DOCUMENT_ID,
        ...overrides,
    };
}

describe("OpeningDecisionDocument.create", () => {
    describe("success", () => {
        it("creates an active document for the given opening decision and type", () => {
            // Arrange
            const input = buildInput({
                type: OpeningDecisionDocumentType.CouncilApproval,
            });

            // Act
            const result = OpeningDecisionDocument.create(input);

            // Assert
            expectSuccessResult(result);
            const { openingDecisionDocument } = result.value;
            expect(openingDecisionDocument.openingDecisionId).toBe(
                VALID_OPENING_DECISION_ID,
            );
            expect(openingDecisionDocument.type).toBe(
                OpeningDecisionDocumentType.CouncilApproval,
            );
            expect(openingDecisionDocument.documentId).toBe(VALID_DOCUMENT_ID);
            expect(openingDecisionDocument.status).toBe(
                OpeningDecisionDocumentStatus.Active,
            );
            expect(openingDecisionDocument.publicationDocumentId).toBe(
                VALID_PUBLICATION_DOCUMENT_ID,
            );
            expect(openingDecisionDocument.id).toMatch(/[0-9a-f-]{36}/);
        });
    });

    describe("failure", () => {
        it("rejects a non-uuid opening decision id with a validation error", () => {
            // Arrange
            const input = buildInput({ openingDecisionId: "not-a-uuid" });

            // Act
            const result = OpeningDecisionDocument.create(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues?.[0]?.path).toEqual([
                "openingDecisionId",
            ]);
        });

        it("rejects a non-uuid publication document id with a validation error", () => {
            // Arrange
            const input = buildInput({ publicationDocumentId: "not-a-uuid" });

            // Act
            const result = OpeningDecisionDocument.create(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues?.[0]?.path).toEqual([
                "publicationDocumentId",
            ]);
        });

        it("rejects a missing publication document id with a validation error", () => {
            // Arrange
            const input = buildInput({ publicationDocumentId: "" });

            // Act
            const result = OpeningDecisionDocument.create(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues?.[0]?.path).toEqual([
                "publicationDocumentId",
            ]);
            expect(result.error.issues?.[0]?.messageKeyword).toBe(
                validation.keywords.required,
            );
        });

        it("rejects an unknown document type with a validation error", () => {
            // Arrange
            const input = buildInput({
                type: "UNKNOWN" as OpeningDecisionDocumentType,
            });

            // Act
            const result = OpeningDecisionDocument.create(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                validation.keywords.invalid,
            );
        });
    });
});

describe("OpeningDecisionDocument.archive", () => {
    describe("success", () => {
        it("moves an active document to archived", () => {
            // Arrange
            const result = OpeningDecisionDocument.create(buildInput());
            expectSuccessResult(result);
            const { openingDecisionDocument } = result.value;

            // Act
            openingDecisionDocument.archive();

            // Assert
            expect(openingDecisionDocument.status).toBe(
                OpeningDecisionDocumentStatus.Archived,
            );
        });
    });
});
