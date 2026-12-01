import { describe, expect, it } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { auditTestingRepository } from "@/tests/integration/audit-testing-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { deleteTerminationDecisionUseCase } from "../../application/delete-termination-decision/delete-termination-decision";
import { deleteTerminationDecisionAction } from "../../application/delete-termination-decision/delete-termination-decision.action";
import { generateTerminationDecisionDocumentAction } from "../../application/generate-termination-decision-document/generate-termination-decision-document.action";
import { TerminationDecisionDocumentType } from "../../domain/termination-decision-document-type";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";
import {
    createLiveProcedureWithTerminationDecision,
    reachApproved,
    reachReadyForApproval,
    reachSigned,
} from "./termination-decision-initial-data-factory";
import { terminationDecisionTestingRepository } from "./termination-decision-testing-repository";

async function createDecision(label: string): Promise<{
    readonly procedureId: string;
    readonly terminationDecisionId: string;
}> {
    return createLiveProcedureWithTerminationDecision({
        organizationName: uniqueName(`DeleteTD ${label} Muni`),
        concedentName: uniqueName(`DeleteTD ${label} Concedent`),
        concessionName: uniqueName(`DeleteTD ${label} Concession`),
    });
}

describe("deleteTerminationDecisionAction", { timeout: 120_000 }, () => {
    describe("success", () => {
        it("removes a draft decision", async () => {
            // Arrange
            const { procedureId, terminationDecisionId } =
                await createDecision("Draft");

            // Act
            const result = await deleteTerminationDecisionAction({
                terminationDecisionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.procedureId).toBe(procedureId);
            expect(
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                ),
            ).toBeNull();
        });

        it("removes the generated documents together with the decision", async () => {
            // Arrange
            const { terminationDecisionId } = await createDecision("WithDocs");
            await reachReadyForApproval(terminationDecisionId);
            const generated = await generateTerminationDecisionDocumentAction({
                terminationDecisionId,
                type: TerminationDecisionDocumentType.CouncilApproval,
            });
            expectSuccessResult(generated);
            const decisionDocumentIds = (
                await terminationDecisionTestingRepository.findDocumentsByTerminationDecisionId(
                    terminationDecisionId,
                )
            ).map((decisionDocument) => decisionDocument.id);

            // Act
            const result = await deleteTerminationDecisionAction({
                terminationDecisionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(
                await terminationDecisionTestingRepository.findDocumentsByTerminationDecisionId(
                    terminationDecisionId,
                ),
            ).toHaveLength(0);
            expect(
                await auditTestingRepository.findDeletedEntityIds(
                    "TerminationDecisionDocument",
                    decisionDocumentIds,
                ),
            ).toEqual(decisionDocumentIds);
            expect(
                await terminationDecisionTestingRepository.findDocumentById(
                    generated.value.documentId,
                ),
            ).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects deleting an approved decision and leaves it in place", async () => {
            // Arrange
            const { terminationDecisionId } = await createDecision("Approved");
            await reachApproved(terminationDecisionId);

            // Act
            const result = await deleteTerminationDecisionAction({
                terminationDecisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.terminationDecisionNotDeletable,
            );
            expect(
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                ),
            ).not.toBeNull();
        });

        it("rejects a decision approved after the deletable check and keeps its documents", async () => {
            // Arrange
            const { terminationDecisionId } = await createDecision("Race");
            await reachReadyForApproval(terminationDecisionId);
            const generated = await generateTerminationDecisionDocumentAction({
                terminationDecisionId,
                type: TerminationDecisionDocumentType.CouncilApproval,
            });
            expectSuccessResult(generated);
            const staleDecision = await terminationDecisionRepository.findById(
                terminationDecisionId,
            );
            expect(staleDecision).not.toBeNull();
            await reachApproved(terminationDecisionId);

            // Act
            const result = await deleteTerminationDecisionUseCase(
                staleDecision as NonNullable<typeof staleDecision>,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.terminationDecisionNotDeletable,
            );
            expect(
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                ),
            ).not.toBeNull();
            expect(
                await terminationDecisionTestingRepository.findDocumentsByTerminationDecisionId(
                    terminationDecisionId,
                ),
            ).not.toHaveLength(0);
            expect(
                await terminationDecisionTestingRepository.findDocumentById(
                    generated.value.documentId,
                ),
            ).not.toBeNull();
        });

        it("rejects deleting a signed decision and leaves it in place", async () => {
            // Arrange
            const { terminationDecisionId } = await createDecision("Signed");
            await reachSigned(terminationDecisionId);

            // Act
            const result = await deleteTerminationDecisionAction({
                terminationDecisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.terminationDecisionNotDeletable,
            );
            expect(
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                ),
            ).not.toBeNull();
        });
    });
});
