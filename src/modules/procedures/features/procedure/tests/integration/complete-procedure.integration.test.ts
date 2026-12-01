import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { capturedDomainEvents } from "@/tests/integration/context";
import { addConcedentEmployee } from "@/tests/integration/shared-initial-data-factory";
import { uniqueEmail } from "@/tests/integration/unique-fixture-data";

import { generateConcessionaireSelectionDecisionDocumentAction } from "../../../concessionaire-selection-decision/application/generate-concessionaire-selection-decision-document/generate-concessionaire-selection-decision-document.action";
import { signConcessionaireSelectionDecisionAction } from "../../../concessionaire-selection-decision/application/sign-concessionaire-selection-decision/sign-concessionaire-selection-decision.action";
import {
    createDraftConcessionaireSelectionDecision,
    createDraftSecondRankedSelectionDecision,
    reachReadyForDownload,
    reachSecondRankedReadyForDownload,
    reachSecondRankedSigned,
} from "../../../concessionaire-selection-decision/tests/integration/concessionaire-selection-decision-initial-data-factory";
import { completeProcedureAction } from "../../application/complete-procedure/complete-procedure.action";
import { ProcedureCompletedEvent } from "../../domain/domain-events";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureTestingRepository } from "./procedure-testing-repository";

const DECISION_NUMBER = "CSD-77/2026";
const DECISION_DATE = new Date("2026-07-01T09:00:00.000Z");

async function signDecision(
    concessionaireSelectionDecisionId: string,
): Promise<void> {
    await reachReadyForDownload(concessionaireSelectionDecisionId);

    const generateResult =
        await generateConcessionaireSelectionDecisionDocumentAction({
            concessionaireSelectionDecisionId,
        });
    expectSuccessResult(generateResult);

    const documentResult = await documentService.createGeneratedDocument({
        body: Buffer.from("signed concessionaire selection decision"),
        name: "signed-concessionaire-selection-decision.pdf",
        contentType: "application/pdf",
        scopeId: concessionaireSelectionDecisionId,
    });
    expectSuccessResult(documentResult);

    const signResult = await signConcessionaireSelectionDecisionAction({
        concessionaireSelectionDecisionId,
        signedDocumentId: documentResult.value.documentId,
        decisionNumber: DECISION_NUMBER,
        decisionDate: DECISION_DATE,
    });
    expectSuccessResult(signResult);
}

describe("completeProcedureAction", { timeout: 120_000 }, () => {
    describe("success", () => {
        it("moves an open procedure to Completed once its decision is signed", async () => {
            // Arrange
            const { procedureId, concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "CompleteProc Success",
                });
            await signDecision(concessionaireSelectionDecisionId);

            // Act
            const result = await completeProcedureAction({ procedureId });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await procedureTestingRepository.findById(procedureId);
            expect(persisted?.status).toBe(ProcedureStatus.Completed);
            expect(persisted?.finishedAt).not.toBeNull();
            expect(
                capturedDomainEvents.filter(
                    (event) =>
                        event.type === ProcedureCompletedEvent.type &&
                        event.payload.procedureId === procedureId,
                ),
            ).toHaveLength(1);
        });

        it("completes on the second-place decision once that one is signed", async () => {
            // Arrange
            const { procedureId, concessionaireSelectionDecisionId } =
                await createDraftSecondRankedSelectionDecision({
                    namePrefix: "CompleteProc Second",
                });
            await reachSecondRankedSigned(concessionaireSelectionDecisionId);

            // Act
            const result = await completeProcedureAction({ procedureId });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await procedureTestingRepository.findById(procedureId);
            expect(persisted?.status).toBe(ProcedureStatus.Completed);
        });

        it("completes on the signed award while a second-place decision is still being prepared", async () => {
            // Arrange
            const { procedureId, concessionaireSelectionDecisionId } =
                await createDraftSecondRankedSelectionDecision({
                    namePrefix: "CompleteProc SecondUnsigned",
                });
            await reachSecondRankedReadyForDownload(
                concessionaireSelectionDecisionId,
            );

            // Act
            const result = await completeProcedureAction({ procedureId });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await procedureTestingRepository.findById(procedureId);
            expect(persisted?.status).toBe(ProcedureStatus.Completed);
        });
    });

    describe("failure", () => {
        it("rejects completing while the decision is not signed and leaves the procedure evaluating", async () => {
            // Arrange
            const { procedureId, concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "CompleteProc NotSigned",
                });
            await reachReadyForDownload(concessionaireSelectionDecisionId);

            // Act
            const result = await completeProcedureAction({ procedureId });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .concessionaireSelectionDecisionNotSigned,
            );
            const persisted =
                await procedureTestingRepository.findById(procedureId);
            expect(persisted?.status).toBe(ProcedureStatus.Open);
            expect(
                capturedDomainEvents.some(
                    (event) => event.type === ProcedureCompletedEvent.type,
                ),
            ).toBe(false);
        });

        it("rejects completing a suspended procedure", async () => {
            // Arrange
            const { procedureId, concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "CompleteProc Suspended",
                });
            await signDecision(concessionaireSelectionDecisionId);
            await procedureTestingRepository.setSuspension(procedureId);

            // Act
            const result = await completeProcedureAction({ procedureId });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.invalidStatusTransition,
            );
            const persisted =
                await procedureTestingRepository.findById(procedureId);
            expect(persisted?.status).toBe(ProcedureStatus.Suspended);
        });

        it("forbids a caller lacking the procedures.manage permission and leaves the procedure open", async () => {
            // Arrange
            const {
                organizationId,
                employeeUserId,
                procedureId,
                concessionaireSelectionDecisionId,
            } = await createDraftConcessionaireSelectionDecision({
                namePrefix: "CompleteProc NoPermission",
            });
            await signDecision(concessionaireSelectionDecisionId);
            await addConcedentEmployee({
                organizationId,
                inviterUserId: employeeUserId,
                email: uniqueEmail("complete-proc-nopermission-clerk"),
                roles: [authorizationRoleNames.organizationAdministrator],
                signInAsEmployee: true,
            });

            // Act & Assert
            await expect(
                completeProcedureAction({ procedureId }),
            ).rejects.toThrow();
            const persisted =
                await procedureTestingRepository.findById(procedureId);
            expect(persisted?.status).toBe(ProcedureStatus.Open);
        });
    });
});
