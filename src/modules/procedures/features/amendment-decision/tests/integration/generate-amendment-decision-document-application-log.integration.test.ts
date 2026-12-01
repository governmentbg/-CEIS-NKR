import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { expectSuccessResult } from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";

import { generateAmendmentDecisionDocumentAction } from "../../application/generate-amendment-decision-document/generate-amendment-decision-document.action";
import {
    createDraftAmendmentDecision,
    reachReadyForDownload,
} from "./amendment-decision-initial-data-factory";

describe("generateAmendmentDecisionDocumentAction", {
    timeout: 180_000,
}, () => {
    describe("success", () => {
        it("records a Procedure/GenerateAmendmentDecisionDocument entry for the generating concedent employee", async () => {
            // Arrange
            const {
                amendmentProcedureId,
                amendmentDecisionId,
                employeeUserId,
            } = await createDraftAmendmentDecision({
                namePrefix: "AppLogGenerateAD",
            });
            await reachReadyForDownload(amendmentDecisionId);

            // Act
            const result = await generateAmendmentDecisionDocumentAction({
                amendmentDecisionId,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.generateAmendmentDecisionDocument,
                        contextKey: "decisionDocumentId",
                        contextValue: result.value.amendmentDecisionDocumentId,
                    },
                );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.procedure,
            );
            expect(persisted?.createdByUserId).toBe(employeeUserId);
            expect(persisted?.context).toEqual({
                procedureId: amendmentProcedureId,
                decisionId: amendmentDecisionId,
                decisionDocumentId: result.value.amendmentDecisionDocumentId,
            });
        });
    });
});
