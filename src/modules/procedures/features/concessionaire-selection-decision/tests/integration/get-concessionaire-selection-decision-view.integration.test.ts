import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { getConcessionaireSelectionDecisionView } from "../../application/get-concessionaire-selection-decision-view/get-concessionaire-selection-decision-view";
import { getProcedureConcessionaireSelectionView } from "../../application/get-procedure-concessionaire-selection-view/get-procedure-concessionaire-selection-view";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";
import { ConcessionaireSelectionDecisionStatus } from "../../domain/concessionaire-selection-decision-status";
import {
    buildUpdateConcessionaireSelectionDecisionDataInput,
    createDraftConcessionaireSelectionDecision,
    createDraftSecondRankedSelectionDecision,
    createOpenProcedure,
    reachReadyForDownload,
    signedDecisionNumber,
} from "./concessionaire-selection-decision-initial-data-factory";

describe("getConcessionaireSelectionDecisionView", { timeout: 60_000 }, () => {
    describe("success", () => {
        it("returns the decision data, the fixed template text and the concedent's чл. 17 clause", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId, concessionName } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "ViewCSD Success",
                });
            const input = buildUpdateConcessionaireSelectionDecisionDataInput(
                concessionaireSelectionDecisionId,
            );
            await reachReadyForDownload(concessionaireSelectionDecisionId);

            // Act
            const result = await getConcessionaireSelectionDecisionView(
                concessionaireSelectionDecisionId,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.procedure.concessionName).toBe(concessionName);
            expect(result.value.decision.status).toBe(
                ConcessionaireSelectionDecisionStatus.ReadyForDownload,
            );
            expect(result.value.decision.isSigned).toBe(false);
            expect(result.value.decision.commissionProtocolNumber).toBe(
                input.commissionProtocolNumber,
            );
            expect(result.value.decision.awardedParticipant?.name).toBe(
                input.awardedParticipant?.name,
            );
            expect(result.value.decision.legalBasisArt17).toContain("чл. 17");
            expect(result.value.decision.appealText).toContain(
                "Комисията за защита на конкуренцията",
            );
            expect(result.value.documents).toHaveLength(0);
            expect(result.value.secondRankDecisionId).toBeNull();
        });

        it("carries the second-place kind and the previous award decision it cites", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId, firstRankedDecisionId } =
                await createDraftSecondRankedSelectionDecision({
                    namePrefix: "ViewCSD2 Success",
                });

            // Act
            const result = await getConcessionaireSelectionDecisionView(
                concessionaireSelectionDecisionId,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.decision.kind).toBe(
                ConcessionaireSelectionDecisionKind.SecondRanked,
            );
            expect(result.value.decision.previousAwardDecisionNumber).toBe(
                signedDecisionNumber,
            );
            expect(result.value.decision.legalBasisBase).toContain(
                "член 121, ал. 2",
            );
            expect(result.value.secondRankDecisionId).toBeNull();
            expect(firstRankedDecisionId).not.toBe(
                concessionaireSelectionDecisionId,
            );
        });

        it("points the first decision at the second-place decision that supersedes it", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId, firstRankedDecisionId } =
                await createDraftSecondRankedSelectionDecision({
                    namePrefix: "ViewCSD2 Notice",
                });

            // Act
            const result = await getConcessionaireSelectionDecisionView(
                firstRankedDecisionId,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.secondRankDecisionId).toBe(
                concessionaireSelectionDecisionId,
            );
        });
    });

    describe("failure", () => {
        it("reports not found for a decision id that does not exist", async () => {
            // Arrange
            const { procedureId } = await createOpenProcedure({
                namePrefix: "ViewCSD NoDecision",
            });

            // Act
            const result =
                await getConcessionaireSelectionDecisionView(procedureId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});

describe("getProcedureConcessionaireSelectionView", { timeout: 60_000 }, () => {
    describe("success", () => {
        it("offers to start the selection for an evaluating procedure without a decision", async () => {
            // Arrange
            const { procedureId, organizationId } = await createOpenProcedure({
                namePrefix: "ViewCSD CanStart",
            });

            // Act
            const view =
                await getProcedureConcessionaireSelectionView(procedureId);

            // Assert
            expect(view.canStartSelection).toBe(true);
            expect(view.canStartSecondRankSelection).toBe(false);
            expect(view.decisions).toEqual([]);
            expect(view.concedentOrganizationId).toBe(organizationId);
        });

        it("reports the existing draft decision as deletable and stops offering to start once one exists", async () => {
            // Arrange
            const { procedureId, concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "ViewCSD HasDecision",
                });

            // Act
            const view =
                await getProcedureConcessionaireSelectionView(procedureId);

            // Assert
            expect(view.canStartSelection).toBe(false);
            expect(view.canStartSecondRankSelection).toBe(false);
            expect(view.decisions).toEqual([
                {
                    id: concessionaireSelectionDecisionId,
                    kind: ConcessionaireSelectionDecisionKind.FirstRanked,
                    isDeletable: true,
                },
            ]);
        });

        it("lists both decisions once a second-place decision exists, the unsigned one deletable", async () => {
            // Arrange
            const {
                procedureId,
                concessionaireSelectionDecisionId,
                firstRankedDecisionId,
            } = await createDraftSecondRankedSelectionDecision({
                namePrefix: "ViewCSD2 Rows",
            });

            // Act
            const view =
                await getProcedureConcessionaireSelectionView(procedureId);

            // Assert
            expect(view.canStartSelection).toBe(false);
            expect(view.canStartSecondRankSelection).toBe(false);
            expect(view.decisions).toEqual([
                {
                    id: firstRankedDecisionId,
                    kind: ConcessionaireSelectionDecisionKind.FirstRanked,
                    isDeletable: false,
                },
                {
                    id: concessionaireSelectionDecisionId,
                    kind: ConcessionaireSelectionDecisionKind.SecondRanked,
                    isDeletable: true,
                },
            ]);
        });
    });
});
