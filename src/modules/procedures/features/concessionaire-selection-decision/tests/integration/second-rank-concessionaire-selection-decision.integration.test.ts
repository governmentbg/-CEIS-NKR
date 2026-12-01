import { describe, expect, it } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { generateConcessionaireSelectionDecisionDocumentAction } from "../../application/generate-concessionaire-selection-decision-document/generate-concessionaire-selection-decision-document.action";
import { updateConcessionaireSelectionDecisionDataAction } from "../../application/update-concessionaire-selection-decision-data/update-concessionaire-selection-decision-data.action";
import { getConcessionaireSelectionDecisionDocumentFileName } from "../../documents/concessionaire-selection-decision-document-content";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";
import { ConcessionaireSelectionDecisionStatus } from "../../domain/concessionaire-selection-decision-status";
import { SecondRankAwardReason } from "../../domain/second-rank-award-reason";
import {
    buildUpdateConcessionaireSelectionDecisionDataInput,
    buildUpdateSecondRankedSelectionDecisionDataInput,
    createDraftSecondRankedSelectionDecision,
    reachSecondRankedReadyForDownload,
    reachSecondRankedSigned,
    secondRankConcessionValue,
    signedSecondRankDecisionDate,
    signedSecondRankDecisionNumber,
} from "./concessionaire-selection-decision-initial-data-factory";
import { concessionaireSelectionDecisionTestingRepository } from "./concessionaire-selection-decision-testing-repository";

describe("second-place concessionaire selection decision", {
    timeout: 120_000,
}, () => {
    describe("success", () => {
        it("stores the second-place data and advances the decision to ready-for-download", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftSecondRankedSelectionDecision({
                    namePrefix: "SecondCSD Update",
                });
            const input = buildUpdateSecondRankedSelectionDecisionDataInput(
                concessionaireSelectionDecisionId,
                {
                    secondRankAwardReason:
                        SecondRankAwardReason.MissingEvidence,
                    improvementConditionRequired: true,
                    improvementConditions: "Подобряване на предложенията.",
                },
            );

            // Act
            const result =
                await updateConcessionaireSelectionDecisionDataAction(input);

            // Assert
            expectSuccessResult(result);
            const persisted =
                await concessionaireSelectionDecisionTestingRepository.findById(
                    concessionaireSelectionDecisionId,
                );
            expect(persisted?.status).toBe(
                ConcessionaireSelectionDecisionStatus.ReadyForDownload,
            );
            expect(persisted?.secondRankAwardReason).toBe(
                input.secondRankAwardReason,
            );
            expect(persisted?.improvementConditionRequired).toBe(true);
            expect(persisted?.improvementConditions).toBe(
                input.improvementConditions,
            );
            expect(persisted?.awardedParticipantName).toBe(
                input.awardedParticipant?.name,
            );
            expect(persisted?.concessionValue?.toNumber()).toBe(
                secondRankConcessionValue,
            );
            expect(persisted?.commissionProtocolNumber).toBeNull();
        });

        it("generates the second-place document and unlocks signing", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftSecondRankedSelectionDecision({
                    namePrefix: "SecondCSD Generate",
                });
            await reachSecondRankedReadyForDownload(
                concessionaireSelectionDecisionId,
            );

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
            const storedDocuments =
                await concessionaireSelectionDecisionTestingRepository.findStoredDocumentsByDecisionId(
                    concessionaireSelectionDecisionId,
                );
            expect(storedDocuments.map((document) => document.name)).toEqual([
                getConcessionaireSelectionDecisionDocumentFileName(
                    ConcessionaireSelectionDecisionKind.SecondRanked,
                ),
            ]);
        });

        it("records the number and date the concedent signed the second-place decision with", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftSecondRankedSelectionDecision({
                    namePrefix: "SecondCSD Sign",
                });

            // Act
            await reachSecondRankedSigned(concessionaireSelectionDecisionId);

            // Assert
            const persisted =
                await concessionaireSelectionDecisionTestingRepository.findById(
                    concessionaireSelectionDecisionId,
                );
            expect(persisted?.status).toBe(
                ConcessionaireSelectionDecisionStatus.Signed,
            );
            expect(persisted?.decisionNumber).toBe(
                signedSecondRankDecisionNumber,
            );
            expect(persisted?.decisionDate).toEqual(
                signedSecondRankDecisionDate,
            );
            expect(persisted?.signedDocumentId).not.toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects the first-ranked field set on a second-place decision", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftSecondRankedSelectionDecision({
                    namePrefix: "SecondCSD WrongShape",
                });
            const input = buildUpdateConcessionaireSelectionDecisionDataInput(
                concessionaireSelectionDecisionId,
            );

            // Act
            const result =
                await updateConcessionaireSelectionDecisionDataAction(input);

            // Assert
            expectFailureResult(result);
            const persisted =
                await concessionaireSelectionDecisionTestingRepository.findById(
                    concessionaireSelectionDecisionId,
                );
            expect(persisted?.status).toBe(
                ConcessionaireSelectionDecisionStatus.Draft,
            );
            expect(persisted?.commissionProtocolNumber).toBeNull();
        });

        it("rejects a second-place decision without a ground for the award", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftSecondRankedSelectionDecision({
                    namePrefix: "SecondCSD NoGround",
                });
            const input = buildUpdateSecondRankedSelectionDecisionDataInput(
                concessionaireSelectionDecisionId,
                { secondRankAwardReason: null },
            );

            // Act
            const result =
                await updateConcessionaireSelectionDecisionDataAction(input);

            // Assert
            expectFailureResult(result);
            const persisted =
                await concessionaireSelectionDecisionTestingRepository.findById(
                    concessionaireSelectionDecisionId,
                );
            expect(persisted?.status).toBe(
                ConcessionaireSelectionDecisionStatus.Draft,
            );
        });
    });
});
