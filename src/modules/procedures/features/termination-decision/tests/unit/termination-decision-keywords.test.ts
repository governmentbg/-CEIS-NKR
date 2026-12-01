import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization-keywords";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { councilApprovalDocumentTypeKeyword } from "../../../../components/decision-council-approval-keyword";
import {
    newProcedureOpeningNoticeTypeKeyword,
    repeatProcedureConditionTypeKeyword,
    terminationDecisionDocumentTypeKeyword,
    terminationDecisionStatusKeyword,
    terminationDecisionTypeKeyword,
    terminationLegalBasisKeyword,
} from "../../components/termination-decision-keywords";
import { NewProcedureOpeningNoticeType } from "../../domain/new-procedure-opening-notice-type";
import { RepeatProcedureConditionType } from "../../domain/repeat-procedure-condition-type";
import { TerminationDecisionDocumentType } from "../../domain/termination-decision-document-type";
import { TerminationDecisionStatus } from "../../domain/termination-decision-status";
import { TerminationDecisionType } from "../../domain/termination-decision-type";
import { TerminationLegalBasis } from "../../domain/termination-legal-basis";

const decision = str.procedures.decision;
const termination = str.procedures.terminationDecision;

describe("termination decision keywords", () => {
    describe("terminationDecisionStatusKeyword", () => {
        describe("success", () => {
            it.each([
                [TerminationDecisionStatus.Draft, decision.statuses.draft],
                [
                    TerminationDecisionStatus.ReadyForApproval,
                    decision.statuses.readyForApproval,
                ],
                [
                    TerminationDecisionStatus.SentForApproval,
                    decision.statuses.sentForApproval,
                ],
                [
                    TerminationDecisionStatus.Approved,
                    decision.statuses.approved,
                ],
                [
                    TerminationDecisionStatus.ReadyForSign,
                    decision.statuses.readyForSign,
                ],
                [TerminationDecisionStatus.Signed, decision.statuses.signed],
            ])("names status %s with its keyword", (status, keyword) => {
                // Arrange
                const expectedKeyword = keyword;

                // Act
                const result = terminationDecisionStatusKeyword(status);

                // Assert
                expect(result).toBe(expectedKeyword);
            });
        });
    });

    describe("terminationDecisionDocumentTypeKeyword", () => {
        describe("success", () => {
            it("names the council approval document with the keyword of the concedent type", () => {
                // Arrange
                const concedentType = ConcedentType.Municipal;

                // Act
                const result = terminationDecisionDocumentTypeKeyword(
                    TerminationDecisionDocumentType.CouncilApproval,
                    concedentType,
                );

                // Assert
                expect(result).toBe(
                    councilApprovalDocumentTypeKeyword(concedentType),
                );
            });

            it("names the concedent signature document with its keyword", () => {
                // Act
                const result = terminationDecisionDocumentTypeKeyword(
                    TerminationDecisionDocumentType.ConcedentSignature,
                    ConcedentType.State,
                );

                // Assert
                expect(result).toBe(decision.versions.types.concedentSignature);
            });
        });
    });

    describe("terminationDecisionTypeKeyword", () => {
        describe("success", () => {
            it.each([
                [
                    TerminationDecisionType.TerminateOnly,
                    termination.initialData.decisionTypes.terminateOnly,
                ],
                [
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                    termination.initialData.decisionTypes
                        .terminateAndRepeatProcedure,
                ],
                [
                    TerminationDecisionType.TerminateAndNewProcedure,
                    termination.initialData.decisionTypes
                        .terminateAndNewProcedure,
                ],
            ])("names decision type %s with its keyword", (type, keyword) => {
                // Act
                const result = terminationDecisionTypeKeyword(type);

                // Assert
                expect(result).toBe(keyword);
            });
        });
    });

    describe("terminationLegalBasisKeyword", () => {
        describe("success", () => {
            it.each([
                [
                    TerminationLegalBasis.Art117_1_1,
                    termination.initialData.legalBases.art117_1_1,
                ],
                [
                    TerminationLegalBasis.Art117_1_2_Art102_1_3,
                    termination.initialData.legalBases.art117_1_2_art102_1_3,
                ],
                [
                    TerminationLegalBasis.Art117_1_3,
                    termination.initialData.legalBases.art117_1_3,
                ],
                [
                    TerminationLegalBasis.Art117_1_4,
                    termination.initialData.legalBases.art117_1_4,
                ],
                [
                    TerminationLegalBasis.Art117_1_5,
                    termination.initialData.legalBases.art117_1_5,
                ],
                [
                    TerminationLegalBasis.Art117_1_6,
                    termination.initialData.legalBases.art117_1_6,
                ],
                [
                    TerminationLegalBasis.Art117_1_7_Art115a_1_2_1,
                    termination.initialData.legalBases.art117_1_7_art115a_1_2_1,
                ],
                [
                    TerminationLegalBasis.Art117_2_Sentence1_Art29_3,
                    termination.initialData.legalBases
                        .art117_2_sentence1_art29_3,
                ],
                [
                    TerminationLegalBasis.Art117_2_Sentence2,
                    termination.initialData.legalBases.art117_2_sentence2,
                ],
            ])(
                "names legal basis %s with its keyword",
                (legalBasis, keyword) => {
                    // Act
                    const result = terminationLegalBasisKeyword(legalBasis);

                    // Assert
                    expect(result).toBe(keyword);
                },
            );
        });
    });

    describe("newProcedureOpeningNoticeTypeKeyword", () => {
        describe("success", () => {
            it.each([
                [
                    NewProcedureOpeningNoticeType.ConcessionNotice,
                    termination.newProcedure.openingNoticeTypes
                        .concessionNotice,
                ],
                [
                    NewProcedureOpeningNoticeType.PriorInformationNotice,
                    termination.newProcedure.openingNoticeTypes
                        .priorInformationNotice,
                ],
                [
                    NewProcedureOpeningNoticeType.NationalNotice,
                    termination.newProcedure.openingNoticeTypes.nationalNotice,
                ],
            ])(
                "names opening notice type %s with its keyword",
                (noticeType, keyword) => {
                    // Act
                    const result =
                        newProcedureOpeningNoticeTypeKeyword(noticeType);

                    // Assert
                    expect(result).toBe(keyword);
                },
            );
        });
    });

    describe("repeatProcedureConditionTypeKeyword", () => {
        describe("success", () => {
            it.each([
                [
                    RepeatProcedureConditionType.SameConditionsExceptDeadlines,
                    termination.repeatProcedure.conditionTypes
                        .sameConditionsExceptDeadlines,
                ],
                [
                    RepeatProcedureConditionType.WithApprovedChanges,
                    termination.repeatProcedure.conditionTypes
                        .withApprovedChanges,
                ],
            ])(
                "names condition type %s with its keyword",
                (conditionType, keyword) => {
                    // Act
                    const result =
                        repeatProcedureConditionTypeKeyword(conditionType);

                    // Assert
                    expect(result).toBe(keyword);
                },
            );
        });
    });
});
