import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { ConcessionaireSelectionDecisionDocument } from "../../domain/concessionaire-selection-decision-document";
import { ConcessionaireSelectionDecisionDocumentStatus } from "../../domain/concessionaire-selection-decision-document-status";

const DECISION_ID = "019ee082-2000-7000-a92b-02af505a2bb6";
const DOCUMENT_ID = "019ee082-3000-7000-a92b-03af505a2bb6";

describe("ConcessionaireSelectionDecisionDocument.create", () => {
    describe("success", () => {
        it("creates an active document linked to the decision and the generated blob", () => {
            // Arrange
            const input = {
                concessionaireSelectionDecisionId: DECISION_ID,
                documentId: DOCUMENT_ID,
            };

            // Act
            const result =
                ConcessionaireSelectionDecisionDocument.create(input);

            // Assert
            expectSuccessResult(result);
            const { concessionaireSelectionDecisionDocument } = result.value;
            expect(
                concessionaireSelectionDecisionDocument.concessionaireSelectionDecisionId,
            ).toBe(input.concessionaireSelectionDecisionId);
            expect(concessionaireSelectionDecisionDocument.documentId).toBe(
                input.documentId,
            );
            expect(concessionaireSelectionDecisionDocument.status).toBe(
                ConcessionaireSelectionDecisionDocumentStatus.Active,
            );
        });
    });

    describe("failure", () => {
        it("rejects a decision id that is not a uuid", () => {
            // Arrange
            const concessionaireSelectionDecisionId = "not-a-uuid";

            // Act
            const result = ConcessionaireSelectionDecisionDocument.create({
                concessionaireSelectionDecisionId,
                documentId: DOCUMENT_ID,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionaireSelectionDecisionId"]],
            });
        });

        it("rejects a document id that is not a uuid", () => {
            // Arrange
            const documentId = "not-a-uuid";

            // Act
            const result = ConcessionaireSelectionDecisionDocument.create({
                concessionaireSelectionDecisionId: DECISION_ID,
                documentId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["documentId"]],
            });
        });
    });
});

describe("ConcessionaireSelectionDecisionDocument.archive", () => {
    describe("success", () => {
        it("moves an active document to archived", () => {
            // Arrange
            const createResult = ConcessionaireSelectionDecisionDocument.create(
                {
                    concessionaireSelectionDecisionId: DECISION_ID,
                    documentId: DOCUMENT_ID,
                },
            );
            expectSuccessResult(createResult);
            const { concessionaireSelectionDecisionDocument } =
                createResult.value;

            // Act
            concessionaireSelectionDecisionDocument.archive();

            // Assert
            expect(concessionaireSelectionDecisionDocument.status).toBe(
                ConcessionaireSelectionDecisionDocumentStatus.Archived,
            );
        });
    });
});
