import { describe, expect, it } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { generateTerminationDecisionDocumentAction } from "../../application/generate-termination-decision-document/generate-termination-decision-document.action";
import { updateTerminationDecisionApprovalActDataAction } from "../../application/update-termination-decision-approval-act-data/update-termination-decision-approval-act-data.action";
import { TerminationDecisionDocumentType } from "../../domain/termination-decision-document-type";
import { TerminationDecisionStatus } from "../../domain/termination-decision-status";
import {
    createLiveProcedureWithTerminationDecision,
    reachApproved,
    reachReadyForApproval,
} from "./termination-decision-initial-data-factory";
import { terminationDecisionTestingRepository } from "./termination-decision-testing-repository";

const APPROVAL_ACT_AUTHORITY = "Общински съвет";
const APPROVAL_ACT_NUMBER = "RA-321/2026";
const APPROVAL_ACT_DATE = new Date("2026-06-25T00:00:00.000Z");
const SIGNATORY_NAME = "Иван Петров";

async function createDecision(label: string): Promise<string> {
    const { terminationDecisionId } =
        await createLiveProcedureWithTerminationDecision({
            organizationName: uniqueName(`ApprovalTD ${label} Muni`),
            concedentName: uniqueName(`ApprovalTD ${label} Concedent`),
            concessionName: uniqueName(`ApprovalTD ${label} Concession`),
        });

    return terminationDecisionId;
}

describe("updateTerminationDecisionApprovalActDataAction", {
    timeout: 120_000,
}, () => {
    describe("success", () => {
        it("records the approval act and moves the decision from SENT_FOR_APPROVAL to APPROVED", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("Success");
            await reachReadyForApproval(terminationDecisionId);
            const councilApproval =
                await generateTerminationDecisionDocumentAction({
                    terminationDecisionId,
                    type: TerminationDecisionDocumentType.CouncilApproval,
                });
            expectSuccessResult(councilApproval);

            // Act
            const result = await updateTerminationDecisionApprovalActDataAction(
                {
                    terminationDecisionId,
                    approvalActAuthority: APPROVAL_ACT_AUTHORITY,
                    approvalActNumber: APPROVAL_ACT_NUMBER,
                    approvalActDate: APPROVAL_ACT_DATE,
                    signatoryName: SIGNATORY_NAME,
                },
            );

            // Assert
            expectSuccessResult(result);
            const persisted =
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                );
            expect(persisted?.status).toBe(TerminationDecisionStatus.Approved);
            expect(persisted?.approvalActAuthority).toBe(
                APPROVAL_ACT_AUTHORITY,
            );
            expect(persisted?.approvalActNumber).toBe(APPROVAL_ACT_NUMBER);
            expect(persisted?.approvalActDate).toEqual(APPROVAL_ACT_DATE);
            expect(persisted?.signatoryName).toBe(SIGNATORY_NAME);
        });

        it("re-saves the approval act when the decision is already APPROVED", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("SuccessResave");
            await reachApproved(terminationDecisionId);

            // Act
            const result = await updateTerminationDecisionApprovalActDataAction(
                {
                    terminationDecisionId,
                    approvalActAuthority: APPROVAL_ACT_AUTHORITY,
                    approvalActNumber: APPROVAL_ACT_NUMBER,
                    approvalActDate: APPROVAL_ACT_DATE,
                    signatoryName: SIGNATORY_NAME,
                },
            );

            // Assert
            expectSuccessResult(result);
            const persisted =
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                );
            expect(persisted?.status).toBe(TerminationDecisionStatus.Approved);
            expect(persisted?.approvalActAuthority).toBe(
                APPROVAL_ACT_AUTHORITY,
            );
            expect(persisted?.approvalActNumber).toBe(APPROVAL_ACT_NUMBER);
            expect(persisted?.approvalActDate).toEqual(APPROVAL_ACT_DATE);
            expect(persisted?.signatoryName).toBe(SIGNATORY_NAME);
        });
    });

    describe("failure", () => {
        it("rejects a decision that is ready for approval but has not yet been approved", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("TooEarly");
            await reachReadyForApproval(terminationDecisionId);

            // Act
            const result = await updateTerminationDecisionApprovalActDataAction(
                {
                    terminationDecisionId,
                    approvalActAuthority: APPROVAL_ACT_AUTHORITY,
                    approvalActNumber: APPROVAL_ACT_NUMBER,
                    approvalActDate: APPROVAL_ACT_DATE,
                    signatoryName: SIGNATORY_NAME,
                },
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.terminationDecisionNotApproved,
            );
            const persisted =
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                );
            expect(persisted?.approvalActAuthority).toBeNull();
        });

        it("rejects a signatory name that is a single word", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("OneWord");
            await reachApproved(terminationDecisionId);

            // Act
            const result = await updateTerminationDecisionApprovalActDataAction(
                {
                    terminationDecisionId,
                    approvalActAuthority: APPROVAL_ACT_AUTHORITY,
                    approvalActNumber: APPROVAL_ACT_NUMBER,
                    approvalActDate: APPROVAL_ACT_DATE,
                    signatoryName: "Иван",
                },
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["signatoryName"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.signatoryNameTooFewWords,
            );
        });
    });
});
