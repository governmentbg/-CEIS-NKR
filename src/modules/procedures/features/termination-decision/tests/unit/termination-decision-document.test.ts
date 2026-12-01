import { describe, expect, it } from "vitest";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { TerminationDecisionDocument } from "../../domain/termination-decision-document";
import { TerminationDecisionDocumentStatus } from "../../domain/termination-decision-document-status";
import { TerminationDecisionDocumentType } from "../../domain/termination-decision-document-type";

const TERMINATION_DECISION_ID = "019ee082-2000-7000-a92b-02af505a2bb6";
const DOCUMENT_ID = "019ee082-3000-7000-a92b-03af505a2bb6";

describe("TerminationDecisionDocument.create", () => {
    describe("success", () => {
        it("creates an ACTIVE document of the requested type", () => {
            // Arrange
            const input = {
                terminationDecisionId: TERMINATION_DECISION_ID,
                type: TerminationDecisionDocumentType.CouncilApproval,
                documentId: DOCUMENT_ID,
            };

            // Act
            const result = TerminationDecisionDocument.create(input);

            // Assert
            expectSuccessResult(result);
            const { terminationDecisionDocument } = result.value;
            expect(terminationDecisionDocument.terminationDecisionId).toBe(
                input.terminationDecisionId,
            );
            expect(terminationDecisionDocument.type).toBe(input.type);
            expect(terminationDecisionDocument.documentId).toBe(
                input.documentId,
            );
            expect(terminationDecisionDocument.status).toBe(
                TerminationDecisionDocumentStatus.Active,
            );
        });
    });

    describe("failure", () => {
        it("rejects a termination decision id that is not a uuid", () => {
            // Arrange
            const terminationDecisionId = "not-a-uuid";

            // Act
            const result = TerminationDecisionDocument.create({
                terminationDecisionId,
                type: TerminationDecisionDocumentType.CouncilApproval,
                documentId: DOCUMENT_ID,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["terminationDecisionId"]],
            });
        });

        it("rejects a document type outside the two supported versions", () => {
            // Arrange
            const type = "PRELIMINARY_CONTROL" as never;

            // Act
            const result = TerminationDecisionDocument.create({
                terminationDecisionId: TERMINATION_DECISION_ID,
                type,
                documentId: DOCUMENT_ID,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["type"]],
            });
        });
    });
});

describe("TerminationDecisionDocument.archive", () => {
    describe("success", () => {
        it("moves an active document to ARCHIVED", () => {
            // Arrange
            const result = TerminationDecisionDocument.create({
                terminationDecisionId: TERMINATION_DECISION_ID,
                type: TerminationDecisionDocumentType.ConcedentSignature,
                documentId: DOCUMENT_ID,
            });
            expectSuccessResult(result);
            const { terminationDecisionDocument } = result.value;

            // Act
            terminationDecisionDocument.archive();

            // Assert
            expect(terminationDecisionDocument.status).toBe(
                TerminationDecisionDocumentStatus.Archived,
            );
        });
    });
});
