import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { expectSuccessResult } from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { generateTerminationDecisionDocumentAction } from "../../application/generate-termination-decision-document/generate-termination-decision-document.action";
import { TerminationDecisionDocumentType } from "../../domain/termination-decision-document-type";
import {
    createLiveProcedureWithTerminationDecision,
    reachReadyForApproval,
} from "./termination-decision-initial-data-factory";

describe("generateTerminationDecisionDocumentAction", {
    timeout: 180_000,
}, () => {
    describe("success", () => {
        it("records a Procedure/GenerateTerminationDecisionDocument entry with the generated document type", async () => {
            // Arrange
            const { procedureId, terminationDecisionId, employeeUserId } =
                await createLiveProcedureWithTerminationDecision({
                    organizationName: uniqueName("AppLogGenerateTD Muni"),
                    concedentName: uniqueName("AppLogGenerateTD Concedent"),
                    concessionName: uniqueName("AppLogGenerateTD Concession"),
                });
            await reachReadyForApproval(terminationDecisionId);
            const documentType =
                TerminationDecisionDocumentType.CouncilApproval;

            // Act
            const result = await generateTerminationDecisionDocumentAction({
                terminationDecisionId,
                type: documentType,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.generateTerminationDecisionDocument,
                        contextKey: "decisionDocumentId",
                        contextValue:
                            result.value.terminationDecisionDocumentId,
                    },
                );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.procedure,
            );
            expect(persisted?.createdByUserId).toBe(employeeUserId);
            expect(persisted?.context).toEqual({
                procedureId,
                decisionId: terminationDecisionId,
                decisionDocumentId: result.value.terminationDecisionDocumentId,
                documentType,
            });
        });
    });
});
