import { describe, expect, it } from "vitest";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { generateAmendmentDecisionDocumentAction } from "../../application/generate-amendment-decision-document/generate-amendment-decision-document.action";
import { getAmendmentDecisionView } from "../../application/get-amendment-decision-view/get-amendment-decision-view";
import { AmendmentDecision } from "../../domain/amendment-decision";
import { AmendmentDecisionDocumentStatus } from "../../domain/amendment-decision-document-status";
import { AmendmentDecisionLegalBasis } from "../../domain/amendment-decision-legal-basis";
import { AmendmentDecisionStatus } from "../../domain/amendment-decision-status";
import {
    createDraftAmendmentDecision,
    reachReadyForDownload,
    reachReadyForSign,
    validFactualCircumstances,
    validSignatoryName,
} from "./amendment-decision-initial-data-factory";
import { amendmentDecisionTestingRepository } from "./amendment-decision-testing-repository";

describe("getAmendmentDecisionView", { timeout: 60_000 }, () => {
    describe("success", () => {
        it("returns the freshly created decision in draft with the static legal texts and the original procedure's official id", async () => {
            // Arrange
            const {
                organizationId,
                originalProcedureId,
                amendmentProcedureId,
                amendmentDecisionId,
                concessionName,
                procedureOfficialId,
            } = await createDraftAmendmentDecision({
                namePrefix: "ViewAD Draft",
            });

            // Act
            const result = await getAmendmentDecisionView(amendmentDecisionId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.procedure.id).toBe(amendmentProcedureId);
            expect(result.value.procedure.amendmentOfProcedureId).toBe(
                originalProcedureId,
            );
            expect(result.value.procedure.concedentOrganizationId).toBe(
                organizationId,
            );
            expect(result.value.procedure.concessionName).toBe(concessionName);
            expect(result.value.decision.id).toBe(amendmentDecisionId);
            expect(result.value.decision.status).toBe(
                AmendmentDecisionStatus.Draft,
            );
            expect(result.value.decision.isSigned).toBe(false);
            expect(result.value.decision.legalBasisBase).toBe(
                AmendmentDecision.legalBasisBase,
            );
            expect(result.value.decision.appealText).toBe(
                AmendmentDecision.appealText,
            );
            expect(result.value.decision.legalBasisArt17).toBe(
                "чл. 17, ал. 5 от Закона за концесиите",
            );
            expect(result.value.decision.concessionName).toBe(concessionName);
            expect(result.value.decision.procedureOfficialId).toBe(
                procedureOfficialId,
            );
            expect(result.value.decision.legalBasisCorrection).toEqual([]);
            expect(result.value.documents).toEqual([]);
        });

        it("derives чл. 17, ал. 4 for a state concedent", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "ViewAD State",
                concedentType: ConcedentType.State,
            });

            // Act
            const result = await getAmendmentDecisionView(amendmentDecisionId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.decision.legalBasisArt17).toBe(
                "чл. 17, ал. 4 от Закона за концесиите",
            );
        });

        it("reflects the saved data, the ready-for-sign status, and the generated document", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "ViewAD Ready",
            });
            const additionalLegalBasis = "Заповед № РД-19 от 2026 г.";
            const documentationChanges = [
                {
                    documentSectionReference: "Раздел III, т. 2, стр. 8",
                    oldText: "20 дни",
                    newText: "35 дни",
                },
            ];
            const additionalDispositiveItems = [
                "Определям срок за изпълнение от 14 дни.",
            ];
            await reachReadyForDownload(amendmentDecisionId, {
                legalBasisCorrection: [AmendmentDecisionLegalBasis.Art81_2],
                additionalLegalBasis,
                hasDocumentationChanges: true,
                documentationChanges,
                additionalDispositiveItems,
            });
            const generateResult =
                await generateAmendmentDecisionDocumentAction({
                    amendmentDecisionId,
                });
            expectSuccessResult(generateResult);

            // Act
            const result = await getAmendmentDecisionView(amendmentDecisionId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.decision.status).toBe(
                AmendmentDecisionStatus.ReadyForSign,
            );
            expect(result.value.decision.isSigned).toBe(false);
            expect(result.value.decision.legalBasisCorrection).toEqual([
                AmendmentDecisionLegalBasis.Art81_2,
            ]);
            expect(result.value.decision.additionalLegalBasis).toBe(
                additionalLegalBasis,
            );
            expect(result.value.decision.factualCircumstances).toBe(
                validFactualCircumstances,
            );
            expect(result.value.decision.hasDocumentationChanges).toBe(true);
            expect(result.value.decision.documentationChanges).toEqual(
                documentationChanges,
            );
            expect(result.value.decision.additionalDispositiveItems).toEqual(
                additionalDispositiveItems,
            );
            expect(result.value.decision.signatoryName).toBe(
                validSignatoryName,
            );
            expect(result.value.documents).toHaveLength(1);
            expect(result.value.documents[0]?.id).toBe(
                generateResult.value.amendmentDecisionDocumentId,
            );
            expect(result.value.documents[0]?.status).toBe(
                AmendmentDecisionDocumentStatus.Active,
            );
        });

        it("reports the signed state so the screen can lock editing and signing", async () => {
            // Arrange
            const { amendmentProcedureId, amendmentDecisionId } =
                await createDraftAmendmentDecision({
                    namePrefix: "ViewAD Signed",
                });
            await reachReadyForSign(amendmentDecisionId);
            await amendmentDecisionTestingRepository.markSigned(
                amendmentProcedureId,
            );

            // Act
            const result = await getAmendmentDecisionView(amendmentDecisionId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.decision.status).toBe(
                AmendmentDecisionStatus.Signed,
            );
            expect(result.value.decision.isSigned).toBe(true);
        });

        it("points a below-threshold amendment at its own corrigendum", async () => {
            // Arrange
            const { amendmentProcedureId, amendmentDecisionId } =
                await createDraftAmendmentDecision({
                    namePrefix: "ViewAD Below",
                });

            // Act
            const result = await getAmendmentDecisionView(amendmentDecisionId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.publicationProcedureId).toBe(
                amendmentProcedureId,
            );
            expect(result.value.hasPublication).toBe(true);
        });

        it("reports no publication for a below-threshold amendment without its corrigendum", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "ViewAD Below NoCorrigendum",
                withCorrigendum: false,
            });

            // Act
            const result = await getAmendmentDecisionView(amendmentDecisionId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.hasPublication).toBe(false);
        });

        it("points an above-threshold amendment at its own publication", async () => {
            // Arrange
            const { amendmentProcedureId, amendmentDecisionId } =
                await createDraftAmendmentDecision({
                    namePrefix: "ViewAD Above",
                    isAboveEuropeanThreshold: true,
                });

            // Act
            const result = await getAmendmentDecisionView(amendmentDecisionId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.publicationProcedureId).toBe(
                amendmentProcedureId,
            );
        });
    });

    describe("failure", () => {
        it("returns a not-found result for a procedure id passed as a decision id", async () => {
            // Arrange
            const { amendmentProcedureId } = await createDraftAmendmentDecision(
                {
                    namePrefix: "ViewAD Original",
                },
            );

            // Act
            const result = await getAmendmentDecisionView(amendmentProcedureId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("returns a not-found result for an unknown amendment decision", async () => {
            // Arrange
            const unknownAmendmentDecisionId = createUuid();

            // Act
            const result = await getAmendmentDecisionView(
                unknownAmendmentDecisionId,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});
