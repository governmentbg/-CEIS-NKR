import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { generateTerminationDecisionDocumentAction } from "../../application/generate-termination-decision-document/generate-termination-decision-document.action";
import { getTerminationDecisionDocumentDownloadUrlAction } from "../../application/get-termination-decision-document-download-url/get-termination-decision-document-download-url.action";
import { TerminationDecisionDocumentStatus } from "../../domain/termination-decision-document-status";
import { TerminationDecisionDocumentType } from "../../domain/termination-decision-document-type";
import { TerminationDecisionStatus } from "../../domain/termination-decision-status";
import {
    createLiveProcedureWithTerminationDecision,
    reachApproved,
    reachReadyForApproval,
} from "./termination-decision-initial-data-factory";
import { terminationDecisionTestingRepository } from "./termination-decision-testing-repository";

async function createDecision(
    label: string,
    concedentType?: ConcedentType,
): Promise<string> {
    const { terminationDecisionId } =
        await createLiveProcedureWithTerminationDecision({
            organizationName: uniqueName(`GenerateTD ${label} Muni`),
            concedentName: uniqueName(`GenerateTD ${label} Concedent`),
            concessionName: uniqueName(`GenerateTD ${label} Concession`),
            concedentType,
        });

    return terminationDecisionId;
}

describe("generateTerminationDecisionDocumentAction", {
    timeout: 120_000,
}, () => {
    describe("success", () => {
        it("renders the council-approval document and sends the decision for approval", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("Council");
            await reachReadyForApproval(terminationDecisionId);

            // Act
            const result = await generateTerminationDecisionDocumentAction({
                terminationDecisionId,
                type: TerminationDecisionDocumentType.CouncilApproval,
            });

            // Assert
            expectSuccessResult(result);
            const document =
                await terminationDecisionTestingRepository.findDocumentById(
                    result.value.documentId,
                );
            expect(document?.contentType).toBe("application/pdf");
            expect(document?.name).toBe(
                "Решение за прекратяване — За одобрение от Общинския съвет.pdf",
            );
            const links =
                await terminationDecisionTestingRepository.findDocumentsByTerminationDecisionId(
                    terminationDecisionId,
                );
            expect(links).toHaveLength(1);
            expect(links[0]?.status).toBe(
                TerminationDecisionDocumentStatus.Active,
            );
            const persisted =
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                );
            expect(persisted?.status).toBe(
                TerminationDecisionStatus.SentForApproval,
            );
        });

        it("names the council-approval document after the Council of Ministers for a state concedent", async () => {
            // Arrange
            const terminationDecisionId = await createDecision(
                "StateCouncil",
                ConcedentType.State,
            );
            await reachReadyForApproval(terminationDecisionId);

            // Act
            const result = await generateTerminationDecisionDocumentAction({
                terminationDecisionId,
                type: TerminationDecisionDocumentType.CouncilApproval,
            });

            // Assert
            expectSuccessResult(result);
            const document =
                await terminationDecisionTestingRepository.findDocumentById(
                    result.value.documentId,
                );
            expect(document?.name).toBe(
                "Решение за прекратяване — За одобрение от Министерския съвет.pdf",
            );
        });

        it("archives the previous version when the same type is regenerated", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("Regen");
            await reachReadyForApproval(terminationDecisionId);
            const first = await generateTerminationDecisionDocumentAction({
                terminationDecisionId,
                type: TerminationDecisionDocumentType.CouncilApproval,
            });
            expectSuccessResult(first);

            // Act
            const second = await generateTerminationDecisionDocumentAction({
                terminationDecisionId,
                type: TerminationDecisionDocumentType.CouncilApproval,
            });

            // Assert
            expectSuccessResult(second);
            const links =
                await terminationDecisionTestingRepository.findDocumentsByTerminationDecisionId(
                    terminationDecisionId,
                );
            expect(links).toHaveLength(2);
            expect(
                links.find(
                    (link) =>
                        link.id === first.value.terminationDecisionDocumentId,
                )?.status,
            ).toBe(TerminationDecisionDocumentStatus.Archived);
            expect(
                links.find(
                    (link) =>
                        link.id === second.value.terminationDecisionDocumentId,
                )?.status,
            ).toBe(TerminationDecisionDocumentStatus.Active);
        });

        it("renders the concedent-signature document and moves the approved decision to ready-for-sign", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("Signature");
            await reachApproved(terminationDecisionId);

            // Act
            const result = await generateTerminationDecisionDocumentAction({
                terminationDecisionId,
                type: TerminationDecisionDocumentType.ConcedentSignature,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                );
            expect(persisted?.status).toBe(
                TerminationDecisionStatus.ReadyForSign,
            );
        });

        it("returns a download url for a generated document", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("Download");
            await reachReadyForApproval(terminationDecisionId);
            const generated = await generateTerminationDecisionDocumentAction({
                terminationDecisionId,
                type: TerminationDecisionDocumentType.CouncilApproval,
            });
            expectSuccessResult(generated);

            // Act
            const result =
                await getTerminationDecisionDocumentDownloadUrlAction({
                    terminationDecisionDocumentId:
                        generated.value.terminationDecisionDocumentId,
                });

            // Assert
            expectSuccessResult(result);
            expect(result.value.url.length).toBeGreaterThan(0);
        });
    });

    describe("failure", () => {
        it("rejects the council-approval document while the decision is still a draft", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("Draft");

            // Act
            const result = await generateTerminationDecisionDocumentAction({
                terminationDecisionId,
                type: TerminationDecisionDocumentType.CouncilApproval,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .terminationDecisionNotReadyForApproval,
            );
            expect(
                await terminationDecisionTestingRepository.findDocumentsByTerminationDecisionId(
                    terminationDecisionId,
                ),
            ).toHaveLength(0);
        });

        it("rejects the concedent-signature document before the decision is approved", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("NotApproved");
            await reachReadyForApproval(terminationDecisionId);

            // Act
            const result = await generateTerminationDecisionDocumentAction({
                terminationDecisionId,
                type: TerminationDecisionDocumentType.ConcedentSignature,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.terminationDecisionNotApproved,
            );
        });
    });
});
