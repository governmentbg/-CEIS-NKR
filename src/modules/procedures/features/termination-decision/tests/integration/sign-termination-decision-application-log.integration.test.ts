import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { expectSuccessResult } from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { signTerminationDecisionAction } from "../../application/sign-termination-decision/sign-termination-decision.action";
import {
    createLiveProcedureWithTerminationDecision,
    reachReadyForSign,
    TERMINATION_DECISION_DATE,
    TERMINATION_DECISION_NUMBER,
    uploadSignedTerminationDocument,
} from "./termination-decision-initial-data-factory";

describe("signTerminationDecisionAction", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("records a Procedure/SignTerminationDecision entry for the signing concedent employee", async () => {
            // Arrange
            const { procedureId, terminationDecisionId, employeeUserId } =
                await createLiveProcedureWithTerminationDecision({
                    organizationName: uniqueName("AppLogSignTD Muni"),
                    concedentName: uniqueName("AppLogSignTD Concedent"),
                    concessionName: uniqueName("AppLogSignTD Concession"),
                });
            await reachReadyForSign(terminationDecisionId);
            const signedDocumentId = await uploadSignedTerminationDocument({
                scopeId: terminationDecisionId,
                contentType: "application/pdf",
            });

            // Act
            const result = await signTerminationDecisionAction({
                terminationDecisionId,
                signedDocumentId,
                decisionNumber: TERMINATION_DECISION_NUMBER,
                decisionDate: TERMINATION_DECISION_DATE,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.signTerminationDecision,
                        contextKey: "decisionId",
                        contextValue: terminationDecisionId,
                    },
                );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.procedure,
            );
            expect(persisted?.operationType).toBe(
                applicationLogOperationType.signTerminationDecision,
            );
            expect(persisted?.createdByUserId).toBe(employeeUserId);
            expect(persisted?.context).toEqual({
                procedureId,
                decisionId: terminationDecisionId,
            });
        });
    });
});
