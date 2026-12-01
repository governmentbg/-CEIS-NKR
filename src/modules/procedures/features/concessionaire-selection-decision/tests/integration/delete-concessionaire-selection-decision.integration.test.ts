import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { auditTestingRepository } from "@/tests/integration/audit-testing-repository";

import { deleteConcessionaireSelectionDecisionAction } from "../../application/delete-concessionaire-selection-decision/delete-concessionaire-selection-decision.action";
import { generateConcessionaireSelectionDecisionDocumentAction } from "../../application/generate-concessionaire-selection-decision-document/generate-concessionaire-selection-decision-document.action";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";
import {
    createDraftConcessionaireSelectionDecision,
    createDraftSecondRankedSelectionDecision,
    reachReadyForDownload,
    reachSecondRankedReadyForDownload,
    reachSecondRankedSigned,
    reachSigned,
} from "./concessionaire-selection-decision-initial-data-factory";
import { concessionaireSelectionDecisionTestingRepository } from "./concessionaire-selection-decision-testing-repository";

describe("deleteConcessionaireSelectionDecisionAction", {
    timeout: 120_000,
}, () => {
    describe("success", () => {
        it("removes a first-ranked decision ready for download and records a DeleteSelectionDecision entry", async () => {
            // Arrange
            const {
                procedureId,
                concessionaireSelectionDecisionId,
                employeeUserId,
            } = await createDraftConcessionaireSelectionDecision({
                namePrefix: "DeleteCSD1 Ready",
            });
            await reachReadyForDownload(concessionaireSelectionDecisionId);

            // Act
            const result = await deleteConcessionaireSelectionDecisionAction({
                concessionaireSelectionDecisionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.procedureId).toBe(procedureId);
            expect(
                await concessionaireSelectionDecisionTestingRepository.findById(
                    concessionaireSelectionDecisionId,
                ),
            ).toBeNull();
            const persisted =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.deleteSelectionDecision,
                        contextKey: "decisionId",
                        contextValue: concessionaireSelectionDecisionId,
                    },
                );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.procedure,
            );
            expect(persisted?.createdByUserId).toBe(employeeUserId);
            expect(persisted?.context).toEqual({
                procedureId,
                decisionId: concessionaireSelectionDecisionId,
            });
        });

        it("removes a draft second-place decision and records a DeleteSecondRankSelectionDecision entry", async () => {
            // Arrange
            const { procedureId, concessionaireSelectionDecisionId } =
                await createDraftSecondRankedSelectionDecision({
                    namePrefix: "DeleteCSD2 Draft",
                });

            // Act
            const result = await deleteConcessionaireSelectionDecisionAction({
                concessionaireSelectionDecisionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.procedureId).toBe(procedureId);
            expect(
                await concessionaireSelectionDecisionTestingRepository.findById(
                    concessionaireSelectionDecisionId,
                ),
            ).toBeNull();
            expect(
                await concessionaireSelectionDecisionTestingRepository.findByProcedureIdAndKind(
                    procedureId,
                    ConcessionaireSelectionDecisionKind.FirstRanked,
                ),
            ).not.toBeNull();
            const persisted =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.deleteSecondRankSelectionDecision,
                        contextKey: "decisionId",
                        contextValue: concessionaireSelectionDecisionId,
                    },
                );
            expect(persisted?.context).toEqual({
                procedureId,
                decisionId: concessionaireSelectionDecisionId,
            });
        });

        it("reclaims every document a decision ready for sign owns", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftSecondRankedSelectionDecision({
                    namePrefix: "DeleteCSD2 Docs",
                });
            await reachSecondRankedReadyForDownload(
                concessionaireSelectionDecisionId,
            );
            const generated =
                await generateConcessionaireSelectionDecisionDocumentAction({
                    concessionaireSelectionDecisionId,
                });
            expectSuccessResult(generated);
            const decisionDocumentIds = (
                await concessionaireSelectionDecisionTestingRepository.findDocumentsByDecisionId(
                    concessionaireSelectionDecisionId,
                )
            ).map((decisionDocument) => decisionDocument.id);

            // Act
            const result = await deleteConcessionaireSelectionDecisionAction({
                concessionaireSelectionDecisionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(
                await concessionaireSelectionDecisionTestingRepository.findDocumentsByDecisionId(
                    concessionaireSelectionDecisionId,
                ),
            ).toHaveLength(0);
            expect(
                await auditTestingRepository.findDeletedEntityIds(
                    "ConcessionaireSelectionDecisionDocument",
                    decisionDocumentIds,
                ),
            ).toEqual(decisionDocumentIds);
            expect(
                await concessionaireSelectionDecisionTestingRepository.findStoredDocumentsByDecisionId(
                    concessionaireSelectionDecisionId,
                ),
            ).toHaveLength(0);
        });
    });

    describe("failure", () => {
        it("rejects deleting a signed second-place decision and leaves it in place", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftSecondRankedSelectionDecision({
                    namePrefix: "DeleteCSD2 Signed",
                });
            await reachSecondRankedSigned(concessionaireSelectionDecisionId);

            // Act
            const result = await deleteConcessionaireSelectionDecisionAction({
                concessionaireSelectionDecisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .concessionaireSelectionDecisionNotDeletable,
            );
            expect(
                await concessionaireSelectionDecisionTestingRepository.findById(
                    concessionaireSelectionDecisionId,
                ),
            ).not.toBeNull();
        });

        it("rejects deleting a signed first-ranked decision", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "DeleteCSD1 Signed",
                });
            await reachSigned(concessionaireSelectionDecisionId);

            // Act
            const result = await deleteConcessionaireSelectionDecisionAction({
                concessionaireSelectionDecisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .concessionaireSelectionDecisionNotDeletable,
            );
            expect(
                await concessionaireSelectionDecisionTestingRepository.findById(
                    concessionaireSelectionDecisionId,
                ),
            ).not.toBeNull();
        });
    });
});
