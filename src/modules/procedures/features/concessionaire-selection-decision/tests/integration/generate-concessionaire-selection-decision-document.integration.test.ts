import { describe, expect, it } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { generateConcessionaireSelectionDecisionDocumentUseCase } from "../../application/generate-concessionaire-selection-decision-document/generate-concessionaire-selection-decision-document";
import { generateConcessionaireSelectionDecisionDocumentAction } from "../../application/generate-concessionaire-selection-decision-document/generate-concessionaire-selection-decision-document.action";
import { getConcessionaireSelectionDecisionDocumentDownloadUrlAction } from "../../application/get-concessionaire-selection-decision-document-download-url/get-concessionaire-selection-decision-document-download-url.action";
import { ConcessionaireSelectionDecisionDocumentStatus } from "../../domain/concessionaire-selection-decision-document-status";
import { ConcessionaireSelectionDecisionStatus } from "../../domain/concessionaire-selection-decision-status";
import { concessionaireSelectionDecisionRepository } from "../../infrastructure/concessionaire-selection-decision-repository";
import {
    createDraftConcessionaireSelectionDecision,
    reachReadyForDownload,
} from "./concessionaire-selection-decision-initial-data-factory";
import { concessionaireSelectionDecisionTestingRepository } from "./concessionaire-selection-decision-testing-repository";

describe("generateConcessionaireSelectionDecisionDocumentAction", {
    timeout: 120_000,
}, () => {
    describe("success", () => {
        it("generates the pdf and moves the decision from ready-for-download to ready-for-sign", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "GenerateCSD Success",
                });
            await reachReadyForDownload(concessionaireSelectionDecisionId);

            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentAction({
                    concessionaireSelectionDecisionId,
                });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await concessionaireSelectionDecisionTestingRepository.findById(
                    concessionaireSelectionDecisionId,
                );
            expect(persisted?.status).toBe(
                ConcessionaireSelectionDecisionStatus.ReadyForSign,
            );
            const documents =
                await concessionaireSelectionDecisionTestingRepository.findDocumentsByDecisionId(
                    concessionaireSelectionDecisionId,
                );
            expect(documents).toHaveLength(1);
            expect(documents[0]?.status).toBe(
                ConcessionaireSelectionDecisionDocumentStatus.Active,
            );
            expect(documents[0]?.documentId).toBe(result.value.documentId);
        });

        it("archives the previous version so only the latest document stays active", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "GenerateCSD Regenerate",
                });
            await reachReadyForDownload(concessionaireSelectionDecisionId);
            const firstResult =
                await generateConcessionaireSelectionDecisionDocumentAction({
                    concessionaireSelectionDecisionId,
                });
            expectSuccessResult(firstResult);

            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentAction({
                    concessionaireSelectionDecisionId,
                });

            // Assert
            expectSuccessResult(result);
            const documents =
                await concessionaireSelectionDecisionTestingRepository.findDocumentsByDecisionId(
                    concessionaireSelectionDecisionId,
                );
            expect(documents).toHaveLength(2);
            const active = documents.filter(
                (document) =>
                    document.status ===
                    ConcessionaireSelectionDecisionDocumentStatus.Active,
            );
            expect(active).toHaveLength(1);
            expect(active[0]?.id).toBe(
                result.value.concessionaireSelectionDecisionDocumentId,
            );
        });

        it("returns a download url for the generated document", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "GenerateCSD Download",
                });
            await reachReadyForDownload(concessionaireSelectionDecisionId);
            const generateResult =
                await generateConcessionaireSelectionDecisionDocumentAction({
                    concessionaireSelectionDecisionId,
                });
            expectSuccessResult(generateResult);

            // Act
            const result =
                await getConcessionaireSelectionDecisionDocumentDownloadUrlAction(
                    {
                        concessionaireSelectionDecisionDocumentId:
                            generateResult.value
                                .concessionaireSelectionDecisionDocumentId,
                    },
                );

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toContain("http");
        });
    });

    describe("failure", () => {
        it("rejects generating while the decision is still a draft", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "GenerateCSD Draft",
                });

            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentAction({
                    concessionaireSelectionDecisionId,
                });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .concessionaireSelectionDecisionNotReadyForDownload,
            );
            const documents =
                await concessionaireSelectionDecisionTestingRepository.findDocumentsByDecisionId(
                    concessionaireSelectionDecisionId,
                );
            expect(documents).toHaveLength(0);
        });

        it("rejects generating after the procedure was terminated", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId, procedureId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "GenerateCSD Terminated",
                });
            await reachReadyForDownload(concessionaireSelectionDecisionId);
            await procedureTestingRepository.setStatusAndSubmissionDeadline(
                procedureId,
                ProcedureStatus.Terminated,
                null,
            );

            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentAction({
                    concessionaireSelectionDecisionId,
                });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .concessionaireSelectionRequiresOpenProcedure,
            );
            const documents =
                await concessionaireSelectionDecisionTestingRepository.findDocumentsByDecisionId(
                    concessionaireSelectionDecisionId,
                );
            expect(documents).toHaveLength(0);
        });

        it("rejects a decision that changed after it was read for generation and rolls back the document", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "GenerateCSD Concurrent",
                });
            await reachReadyForDownload(concessionaireSelectionDecisionId);
            const staleDecision =
                await concessionaireSelectionDecisionRepository.findById(
                    concessionaireSelectionDecisionId,
                );
            if (!staleDecision) {
                throw new Error("Expected the decision to exist.");
            }
            await concessionaireSelectionDecisionTestingRepository.advanceConcurrencyToken(
                concessionaireSelectionDecisionId,
            );

            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentUseCase(
                    staleDecision,
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.invalidStatusTransition,
            );
            const persisted =
                await concessionaireSelectionDecisionTestingRepository.findById(
                    concessionaireSelectionDecisionId,
                );
            expect(persisted?.status).toBe(
                ConcessionaireSelectionDecisionStatus.ReadyForDownload,
            );
            const documents =
                await concessionaireSelectionDecisionTestingRepository.findDocumentsByDecisionId(
                    concessionaireSelectionDecisionId,
                );
            expect(documents).toHaveLength(0);
            const storedDocuments =
                await concessionaireSelectionDecisionTestingRepository.findStoredDocumentsByDecisionId(
                    concessionaireSelectionDecisionId,
                );
            expect(storedDocuments).toHaveLength(0);
        });
    });
});
