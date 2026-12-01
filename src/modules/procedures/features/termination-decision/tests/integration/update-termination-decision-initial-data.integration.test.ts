import { describe, expect, it } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { generateTerminationDecisionDocumentAction } from "../../application/generate-termination-decision-document/generate-termination-decision-document.action";
import { updateTerminationDecisionInitialDataAction } from "../../application/update-termination-decision-initial-data/update-termination-decision-initial-data.action";
import { NewProcedureOpeningNoticeType } from "../../domain/new-procedure-opening-notice-type";
import { RepeatProcedureConditionType } from "../../domain/repeat-procedure-condition-type";
import { TerminationDecisionDocumentType } from "../../domain/termination-decision-document-type";
import { TerminationDecisionStatus } from "../../domain/termination-decision-status";
import { TerminationDecisionType } from "../../domain/termination-decision-type";
import { TerminationLegalBasis } from "../../domain/termination-legal-basis";
import {
    buildInitialDataInput,
    createLiveProcedureWithTerminationDecision,
    reachApproved,
    reachReadyForApproval,
    TERMINATION_FACTUAL_CIRCUMSTANCES,
    TERMINATION_MOTIVES,
} from "./termination-decision-initial-data-factory";
import { terminationDecisionTestingRepository } from "./termination-decision-testing-repository";

async function createDecision(label: string): Promise<string> {
    const { terminationDecisionId } =
        await createLiveProcedureWithTerminationDecision({
            organizationName: uniqueName(`UpdateTD ${label} Muni`),
            concedentName: uniqueName(`UpdateTD ${label} Concedent`),
            concessionName: uniqueName(`UpdateTD ${label} Concession`),
        });

    return terminationDecisionId;
}

describe("updateTerminationDecisionInitialDataAction", {
    timeout: 60_000,
}, () => {
    describe("success", () => {
        it("saves a terminate-only decision and marks it ready for approval", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("Only");
            const additionalDispositiveItems = [
                "Допълнителна разпоредителна точка",
            ];

            // Act
            const result = await updateTerminationDecisionInitialDataAction(
                buildInitialDataInput(terminationDecisionId, {
                    additionalDispositiveItems,
                }),
            );

            // Assert
            expectSuccessResult(result);
            const persisted =
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                );
            expect(persisted?.status).toBe(
                TerminationDecisionStatus.ReadyForApproval,
            );
            expect(persisted?.terminationDecisionType).toBe(
                TerminationDecisionType.TerminateOnly,
            );
            expect(persisted?.terminationLegalBasis).toBe(
                TerminationLegalBasis.Art117_1_1,
            );
            expect(persisted?.factualCircumstances).toBe(
                TERMINATION_FACTUAL_CIRCUMSTANCES,
            );
            expect(persisted?.motives).toBe(TERMINATION_MOTIVES);
            expect(persisted?.additionalDispositiveItems).toEqual(
                additionalDispositiveItems,
            );
        });

        it("saves the new-procedure block with its contract entry conditions", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("New");
            const newProcedureConcessionName = uniqueName("Нова концесия");
            const contractEntryConditions = [
                { condition: "Осигурено финансиране", term: "60 дни" },
            ];

            // Act
            const result = await updateTerminationDecisionInitialDataAction(
                buildInitialDataInput(terminationDecisionId, {
                    terminationDecisionType:
                        TerminationDecisionType.TerminateAndNewProcedure,
                    newProcedureConcessionName,
                    newProcedureOpeningNoticeType:
                        NewProcedureOpeningNoticeType.NationalNotice,
                    hasContractEntryConditions: true,
                    contractEntryConditions,
                }),
            );

            // Assert
            expectSuccessResult(result);
            const persisted =
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                );
            expect(persisted?.newProcedureConcessionName).toBe(
                newProcedureConcessionName,
            );
            expect(persisted?.newProcedureOpeningNoticeType).toBe(
                NewProcedureOpeningNoticeType.NationalNotice,
            );
            expect(persisted?.hasContractEntryConditions).toBe(true);
            expect(persisted?.contractEntryConditions).toEqual(
                contractEntryConditions,
            );
        });

        it("saves the repeat-procedure block with its approved changes", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("Repeat");
            const openingNoticeChanges = [
                {
                    noticeSectionReference: "Раздел II.1",
                    oldText: "30 дни",
                    newText: "60 дни",
                },
            ];
            const documentationChanges = [
                {
                    documentSectionReference: "т. 4.2, стр. 12",
                    oldText: "Стара клауза",
                    newText: "Нова клауза",
                },
            ];

            // Act
            const result = await updateTerminationDecisionInitialDataAction(
                buildInitialDataInput(terminationDecisionId, {
                    terminationDecisionType:
                        TerminationDecisionType.TerminateAndRepeatProcedure,
                    repeatProcedureConditionType:
                        RepeatProcedureConditionType.WithApprovedChanges,
                    openingNoticeChanges,
                    documentationChanges,
                }),
            );

            // Assert
            expectSuccessResult(result);
            const persisted =
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                );
            expect(persisted?.repeatProcedureConditionType).toBe(
                RepeatProcedureConditionType.WithApprovedChanges,
            );
            expect(persisted?.openingNoticeChanges).toEqual(
                openingNoticeChanges,
            );
            expect(persisted?.documentationChanges).toEqual(
                documentationChanges,
            );
        });

        it("returns a decision already sent for approval to ready for approval when its text is edited", async () => {
            // Arrange — the council-approval document has gone out, so the
            // approval in flight covers the previous text.
            const terminationDecisionId = await createDecision("Resent");
            const updatedMotives = "Изменени мотиви за прекратяване.";
            await reachReadyForApproval(terminationDecisionId);
            const councilApproval =
                await generateTerminationDecisionDocumentAction({
                    terminationDecisionId,
                    type: TerminationDecisionDocumentType.CouncilApproval,
                });
            expectSuccessResult(councilApproval);
            const sent = await terminationDecisionTestingRepository.findById(
                terminationDecisionId,
            );
            expect(sent?.status).toBe(
                TerminationDecisionStatus.SentForApproval,
            );

            // Act
            const result = await updateTerminationDecisionInitialDataAction(
                buildInitialDataInput(terminationDecisionId, {
                    motives: updatedMotives,
                }),
            );

            // Assert
            expectSuccessResult(result);
            const persisted =
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                );
            expect(persisted?.status).toBe(
                TerminationDecisionStatus.ReadyForApproval,
            );
            expect(persisted?.motives).toBe(updatedMotives);
        });

        it("resets an approved decision and clears its approval act when its text is edited", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("Reapprove");
            const updatedMotives = "Преработени мотиви за прекратяване.";
            await reachApproved(terminationDecisionId);

            // Act
            const result = await updateTerminationDecisionInitialDataAction(
                buildInitialDataInput(terminationDecisionId, {
                    motives: updatedMotives,
                }),
            );

            // Assert
            expectSuccessResult(result);
            const persisted =
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                );
            expect(persisted?.status).toBe(
                TerminationDecisionStatus.ReadyForApproval,
            );
            expect(persisted?.approvalActAuthority).toBeNull();
            expect(persisted?.approvalActNumber).toBeNull();
            expect(persisted?.approvalActDate).toBeNull();
            expect(persisted?.signatoryName).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects a repeat procedure with a legal basis that is unavailable for it", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("BadBasis");

            // Act
            const result = await updateTerminationDecisionInitialDataAction(
                buildInitialDataInput(terminationDecisionId, {
                    terminationDecisionType:
                        TerminationDecisionType.TerminateAndRepeatProcedure,
                    terminationLegalBasis: TerminationLegalBasis.Art117_1_3,
                    repeatProcedureConditionType:
                        RepeatProcedureConditionType.SameConditionsExceptDeadlines,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["terminationLegalBasis"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.terminationLegalBasisNotAvailable,
            );
            const persisted =
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                );
            expect(persisted?.status).toBe(TerminationDecisionStatus.Draft);
        });

        it("rejects a new procedure without its required block", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("MissingNew");

            // Act
            const result = await updateTerminationDecisionInitialDataAction(
                buildInitialDataInput(terminationDecisionId, {
                    terminationDecisionType:
                        TerminationDecisionType.TerminateAndNewProcedure,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [
                    ["newProcedureConcessionName"],
                    ["newProcedureOpeningNoticeType"],
                    ["hasContractEntryConditions"],
                ],
            });
        });

        it("rejects new-procedure data on a terminate-only decision", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("StrayNew");

            // Act
            const result = await updateTerminationDecisionInitialDataAction(
                buildInitialDataInput(terminationDecisionId, {
                    newProcedureConcessionName:
                        uniqueName("Не трябва да е тук"),
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["newProcedureConcessionName"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .terminationNewProcedureDataMustBeEmpty,
            );
        });

        it("rejects a with-approved-changes repeat procedure that carries no changes", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("NoChanges");

            // Act
            const result = await updateTerminationDecisionInitialDataAction(
                buildInitialDataInput(terminationDecisionId, {
                    terminationDecisionType:
                        TerminationDecisionType.TerminateAndRepeatProcedure,
                    repeatProcedureConditionType:
                        RepeatProcedureConditionType.WithApprovedChanges,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [
                    ["openingNoticeChanges"],
                    ["documentationChanges"],
                ],
            });
        });

        it("rejects missing factual circumstances and motives", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("MissingText");

            // Act
            const result = await updateTerminationDecisionInitialDataAction(
                buildInitialDataInput(terminationDecisionId, {
                    factualCircumstances: null,
                    motives: null,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["factualCircumstances"], ["motives"]],
            });
        });

        it("forbids an officer from another organization and leaves the decision unchanged", async () => {
            // Arrange
            const terminationDecisionId = await createDecision("Foreign");
            await createConcedent({
                organizationName: uniqueName("UpdateTD Outsider Muni"),
                concedentName: uniqueName("UpdateTD Outsider Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                updateTerminationDecisionInitialDataAction(
                    buildInitialDataInput(terminationDecisionId),
                ),
            ).rejects.toThrow();
            const persisted =
                await terminationDecisionTestingRepository.findById(
                    terminationDecisionId,
                );
            expect(persisted?.status).toBe(TerminationDecisionStatus.Draft);
            expect(persisted?.factualCircumstances).toBeNull();
        });
    });
});
