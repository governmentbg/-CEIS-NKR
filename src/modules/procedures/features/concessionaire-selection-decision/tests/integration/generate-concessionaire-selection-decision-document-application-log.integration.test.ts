import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { expectSuccessResult } from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";

import { generateConcessionaireSelectionDecisionDocumentAction } from "../../application/generate-concessionaire-selection-decision-document/generate-concessionaire-selection-decision-document.action";
import {
    createDraftConcessionaireSelectionDecision,
    reachReadyForDownload,
} from "./concessionaire-selection-decision-initial-data-factory";

describe("generateConcessionaireSelectionDecisionDocumentAction", {
    timeout: 180_000,
}, () => {
    describe("success", () => {
        it("records a Procedure/GenerateSelectionDecisionDocument entry for the generating concedent employee", async () => {
            // Arrange
            const {
                procedureId,
                concessionaireSelectionDecisionId,
                employeeUserId,
            } = await createDraftConcessionaireSelectionDecision({
                namePrefix: "AppLogGenerateCSD",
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
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.generateSelectionDecisionDocument,
                        contextKey: "decisionDocumentId",
                        contextValue:
                            result.value
                                .concessionaireSelectionDecisionDocumentId,
                    },
                );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.procedure,
            );
            expect(persisted?.createdByUserId).toBe(employeeUserId);
            expect(persisted?.context).toEqual({
                procedureId,
                decisionId: concessionaireSelectionDecisionId,
                decisionDocumentId:
                    result.value.concessionaireSelectionDecisionDocumentId,
            });
        });
    });
});
