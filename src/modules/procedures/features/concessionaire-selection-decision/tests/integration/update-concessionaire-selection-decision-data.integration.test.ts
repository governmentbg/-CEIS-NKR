import { describe, expect, it } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { updateConcessionaireSelectionDecisionDataAction } from "../../application/update-concessionaire-selection-decision-data/update-concessionaire-selection-decision-data.action";
import { ConcessionaireSelectionDecisionStatus } from "../../domain/concessionaire-selection-decision-status";
import {
    buildUpdateConcessionaireSelectionDecisionDataInput,
    createDraftConcessionaireSelectionDecision,
} from "./concessionaire-selection-decision-initial-data-factory";
import { concessionaireSelectionDecisionTestingRepository } from "./concessionaire-selection-decision-testing-repository";

describe("updateConcessionaireSelectionDecisionDataAction", {
    timeout: 60_000,
}, () => {
    describe("success", () => {
        it("stores the decision data and moves the decision from draft to ready-for-download", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "UpdateCSD Success",
                });
            const input = buildUpdateConcessionaireSelectionDecisionDataInput(
                concessionaireSelectionDecisionId,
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
            expect(persisted?.commissionProtocolNumber).toBe(
                input.commissionProtocolNumber,
            );
            expect(persisted?.awardedParticipantName).toBe(
                input.awardedParticipant?.name,
            );
            expect(persisted?.concessionValue?.toNumber()).toBe(
                input.concessionValue,
            );
            expect(persisted?.contractSigningTermDays).toBe(
                input.contractSigningTermDays,
            );
        });

        it("stores the group members and the representative for a group participant", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "UpdateCSD Group",
                });
            const groupMembers = [
                { name: "Партньор АД", registrationData: "111222333" },
            ];
            const input = buildUpdateConcessionaireSelectionDecisionDataInput(
                concessionaireSelectionDecisionId,
                {
                    awardedParticipant: {
                        name: "Концесия Груп ЕООД",
                        registrationData: "203456789",
                        nationality: "BGR",
                        isGroup: true,
                        groupMembers,
                        groupRepresentative: "Концесия Груп ЕООД",
                    },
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
            expect(persisted?.awardedParticipantIsGroup).toBe(true);
            expect(persisted?.awardedParticipantGroupMembers).toEqual(
                groupMembers,
            );
            expect(persisted?.awardedParticipantGroupRepresentative).toBe(
                "Концесия Груп ЕООД",
            );
        });

        it("drops blank requirement rows and trims the remaining ones", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "UpdateCSD BlankRows",
                });
            const input = buildUpdateConcessionaireSelectionDecisionDataInput(
                concessionaireSelectionDecisionId,
                {
                    technicalFunctionalRequirements: [
                        "  Поддържане на плажната ивица целогодишно.  ",
                        "   ",
                        "",
                    ],
                    legalRequirements: [
                        "",
                        "Сключване на застраховка за срока на концесията.",
                    ],
                    otherFinancialEconomicRequirements: [" "],
                    additionalDispositiveItems: ["", " Точка 1. "],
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
            expect(persisted?.technicalFunctionalRequirements).toEqual([
                "Поддържане на плажната ивица целогодишно.",
            ]);
            expect(persisted?.legalRequirements).toEqual([
                "Сключване на застраховка за срока на концесията.",
            ]);
            expect(persisted?.otherFinancialEconomicRequirements).toEqual([]);
            expect(persisted?.additionalDispositiveItems).toEqual(["Точка 1."]);
        });
    });

    describe("failure", () => {
        it("rejects a group participant without members", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "UpdateCSD EmptyGroup",
                });
            const input = buildUpdateConcessionaireSelectionDecisionDataInput(
                concessionaireSelectionDecisionId,
                {
                    awardedParticipant: {
                        name: "Концесия Груп ЕООД",
                        registrationData: "203456789",
                        nationality: "BGR",
                        isGroup: true,
                        groupMembers: [],
                        groupRepresentative: "Концесия Груп ЕООД",
                    },
                },
            );

            // Act
            const result =
                await updateConcessionaireSelectionDecisionDataAction(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.groupMembersRequired,
            );
            const persisted =
                await concessionaireSelectionDecisionTestingRepository.findById(
                    concessionaireSelectionDecisionId,
                );
            expect(persisted?.status).toBe(
                ConcessionaireSelectionDecisionStatus.Draft,
            );
        });

        it("rejects an empty technical and functional requirements list", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "UpdateCSD NoTechnical",
                });
            const input = buildUpdateConcessionaireSelectionDecisionDataInput(
                concessionaireSelectionDecisionId,
                { technicalFunctionalRequirements: [] },
            );

            // Act
            const result =
                await updateConcessionaireSelectionDecisionDataAction(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["technicalFunctionalRequirements"]],
            });
            expect(
                result.error.issues?.find(
                    (issue) =>
                        issue.path[0] === "technicalFunctionalRequirements",
                )?.messageKeyword,
            ).toBe(
                keywords.procedures.errors
                    .technicalFunctionalRequirementsRequired,
            );
        });

        it("rejects legal requirements made only of blank rows", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "UpdateCSD BlankLegal",
                });
            const input = buildUpdateConcessionaireSelectionDecisionDataInput(
                concessionaireSelectionDecisionId,
                { legalRequirements: ["", "   "] },
            );

            // Act
            const result =
                await updateConcessionaireSelectionDecisionDataAction(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["legalRequirements"]],
            });
            expect(
                result.error.issues?.find(
                    (issue) => issue.path[0] === "legalRequirements",
                )?.messageKeyword,
            ).toBe(keywords.procedures.errors.legalRequirementsRequired);
        });

        it("rejects a missing contract signing subject", async () => {
            // Arrange
            const { concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "UpdateCSD NoSubject",
                });
            const input = buildUpdateConcessionaireSelectionDecisionDataInput(
                concessionaireSelectionDecisionId,
                { contractSigningSubject: null },
            );

            // Act
            const result =
                await updateConcessionaireSelectionDecisionDataAction(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["contractSigningSubject"]],
            });
        });
    });
});
