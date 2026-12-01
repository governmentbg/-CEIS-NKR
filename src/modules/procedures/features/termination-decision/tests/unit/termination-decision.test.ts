import { describe, expect, it, vi } from "vitest";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import { validation } from "@/building-blocks/domain/validation";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { NewProcedureOpeningNoticeType } from "../../domain/new-procedure-opening-notice-type";
import { RepeatProcedureConditionType } from "../../domain/repeat-procedure-condition-type";
import {
    TerminationDecision,
    type TerminationDecisionProps,
    type UpdateTerminationDecisionApprovalActDataInput,
    type UpdateTerminationDecisionInitialDataInput,
} from "../../domain/termination-decision";
import { TerminationDecisionDocumentType } from "../../domain/termination-decision-document-type";
import { TerminationDecisionStatus } from "../../domain/termination-decision-status";
import { TerminationDecisionType } from "../../domain/termination-decision-type";
import { TerminationLegalBasis } from "../../domain/termination-legal-basis";

const VALID_PROCEDURE_ID = "019ee082-1de6-7000-a92b-01af505a2bb6";
const SIGNED_DOCUMENT_ID = "019ee082-3000-7000-a92b-03af505a2bb6";
const APPROVAL_ACT_DATE = new Date("2026-06-25T00:00:00.000Z");
const DECISION_DATE = new Date("2026-06-26T12:00:00.000Z");

function buildProps(
    overrides: Partial<TerminationDecisionProps> = {},
): TerminationDecisionProps {
    return {
        id: "019ee082-2000-7000-a92b-02af505a2bb6",
        procedureId: VALID_PROCEDURE_ID,
        isForProcedureAboveEuropeanThreshold: false,
        isForOpenProcedure: true,
        status: TerminationDecisionStatus.Draft,
        terminationDecisionType: null,
        terminationLegalBasis: null,
        additionalLegalBasis: null,
        factualCircumstances: null,
        motives: null,
        additionalDispositiveItems: [],
        newProcedureConcessionName: null,
        newProcedureOpeningNoticeType: null,
        hasContractEntryConditions: null,
        contractEntryConditions: [],
        repeatProcedureConditionType: null,
        openingNoticeChanges: [],
        documentationChanges: [],
        approvalActAuthority: null,
        approvalActNumber: null,
        approvalActDate: null,
        signatoryName: null,
        signedTerminationDecisionDocumentId: null,
        decisionNumber: null,
        decisionDate: null,
        ...overrides,
    };
}

function buildInitialDataInput(
    overrides: Partial<UpdateTerminationDecisionInitialDataInput> = {},
): UpdateTerminationDecisionInitialDataInput {
    return {
        terminationDecisionType: TerminationDecisionType.TerminateOnly,
        terminationLegalBasis: TerminationLegalBasis.Art117_1_1,
        additionalLegalBasis: null,
        factualCircumstances: "No compliant offer was submitted.",
        motives: "The procedure can no longer reach an award.",
        additionalDispositiveItems: [],
        newProcedureConcessionName: null,
        newProcedureOpeningNoticeType: null,
        hasContractEntryConditions: null,
        contractEntryConditions: [],
        repeatProcedureConditionType: null,
        openingNoticeChanges: [],
        documentationChanges: [],
        ...overrides,
    };
}

function buildApprovalActDataInput(
    overrides: Partial<UpdateTerminationDecisionApprovalActDataInput> = {},
): UpdateTerminationDecisionApprovalActDataInput {
    return {
        approvalActAuthority: "Municipal Council",
        approvalActNumber: "RA-123/2026",
        approvalActDate: APPROVAL_ACT_DATE,
        signatoryName: "Ivan Petrov",
        ...overrides,
    };
}

describe("TerminationDecision.create", () => {
    describe("success", () => {
        it("starts in DRAFT with every decision field empty", () => {
            // Arrange
            const input = {
                procedureId: VALID_PROCEDURE_ID,
                isForProcedureAboveEuropeanThreshold: true,
                isForOpenProcedure: false,
            };

            // Act
            const result = TerminationDecision.create(input);

            // Assert
            expectSuccessResult(result);
            const { terminationDecision } = result.value;
            expect(terminationDecision.procedureId).toBe(input.procedureId);
            expect(
                terminationDecision.isForProcedureAboveEuropeanThreshold,
            ).toBe(input.isForProcedureAboveEuropeanThreshold);
            expect(terminationDecision.isForOpenProcedure).toBe(
                input.isForOpenProcedure,
            );
            expect(terminationDecision.status).toBe(
                TerminationDecisionStatus.Draft,
            );
            expect(terminationDecision.terminationDecisionType).toBeNull();
            expect(terminationDecision.terminationLegalBasis).toBeNull();
            expect(terminationDecision.additionalDispositiveItems).toEqual([]);
            expect(terminationDecision.contractEntryConditions).toEqual([]);
            expect(terminationDecision.openingNoticeChanges).toEqual([]);
            expect(terminationDecision.documentationChanges).toEqual([]);
        });
    });

    describe("failure", () => {
        it("rejects a procedure id that is not a uuid", () => {
            // Arrange
            const procedureId = "not-a-uuid";

            // Act
            const result = TerminationDecision.create({
                procedureId,
                isForProcedureAboveEuropeanThreshold: false,
                isForOpenProcedure: true,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureId"]],
            });
        });
    });
});

describe("TerminationDecision.updateInitialData", () => {
    describe("success", () => {
        it("moves a draft to READY_FOR_APPROVAL and stores the terminate-only data", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const input = buildInitialDataInput({
                additionalLegalBasis: "Additional statutory ground",
                additionalDispositiveItems: ["Publish the decision"],
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectSuccessResult(result);
            expect(terminationDecision.status).toBe(
                TerminationDecisionStatus.ReadyForApproval,
            );
            expect(terminationDecision.terminationDecisionType).toBe(
                input.terminationDecisionType,
            );
            expect(terminationDecision.terminationLegalBasis).toBe(
                input.terminationLegalBasis,
            );
            expect(terminationDecision.additionalLegalBasis).toBe(
                input.additionalLegalBasis,
            );
            expect(terminationDecision.factualCircumstances).toBe(
                input.factualCircumstances,
            );
            expect(terminationDecision.motives).toBe(input.motives);
            expect(terminationDecision.additionalDispositiveItems).toEqual(
                input.additionalDispositiveItems,
            );
        });

        it("stores the new-procedure block with its contract entry conditions", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const contractEntryConditions = [
                {
                    condition: "Secure the construction permit",
                    term: "3 months",
                },
            ];
            const input = buildInitialDataInput({
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndNewProcedure,
                newProcedureConcessionName: "Seaside parking concession",
                newProcedureOpeningNoticeType:
                    NewProcedureOpeningNoticeType.ConcessionNotice,
                hasContractEntryConditions: true,
                contractEntryConditions,
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectSuccessResult(result);
            expect(terminationDecision.newProcedureConcessionName).toBe(
                input.newProcedureConcessionName,
            );
            expect(terminationDecision.newProcedureOpeningNoticeType).toBe(
                input.newProcedureOpeningNoticeType,
            );
            expect(terminationDecision.hasContractEntryConditions).toBe(true);
            expect(terminationDecision.contractEntryConditions).toEqual(
                contractEntryConditions,
            );
        });

        it("stores the repeat-procedure block with its approved changes", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const openingNoticeChanges = [
                {
                    noticeSectionReference: "Section II.2.7",
                    oldText: "24 months",
                    newText: "36 months",
                },
            ];
            const documentationChanges = [
                {
                    documentSectionReference: "Documentation, p. 12",
                    oldText: "Two guarantees",
                    newText: "One guarantee",
                },
            ];
            const input = buildInitialDataInput({
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                repeatProcedureConditionType:
                    RepeatProcedureConditionType.WithApprovedChanges,
                openingNoticeChanges,
                documentationChanges,
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectSuccessResult(result);
            expect(terminationDecision.repeatProcedureConditionType).toBe(
                input.repeatProcedureConditionType,
            );
            expect(terminationDecision.openingNoticeChanges).toEqual(
                openingNoticeChanges,
            );
            expect(terminationDecision.documentationChanges).toEqual(
                documentationChanges,
            );
            expect(terminationDecision.createsRepeatProcedure).toBe(true);
        });

        it("accepts change rows that add information with nothing «Вместо»", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const openingNoticeChanges = [
                {
                    noticeSectionReference: "Section II.2.8",
                    oldText: "",
                    newText: "A new subcontracting condition.",
                },
            ];
            const documentationChanges = [
                {
                    documentSectionReference: "Documentation, p. 14",
                    oldText: "",
                    newText: "A new annex.",
                },
            ];
            const input = buildInitialDataInput({
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                repeatProcedureConditionType:
                    RepeatProcedureConditionType.WithApprovedChanges,
                openingNoticeChanges,
                documentationChanges,
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectSuccessResult(result);
            expect(terminationDecision.openingNoticeChanges).toEqual(
                openingNoticeChanges,
            );
            expect(terminationDecision.documentationChanges).toEqual(
                documentationChanges,
            );
        });

        it("resets a decision already sent for approval to READY_FOR_APPROVAL", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({
                    status: TerminationDecisionStatus.SentForApproval,
                }),
            );

            // Act
            const result = terminationDecision.updateInitialData(
                buildInitialDataInput(),
            );

            // Assert
            expectSuccessResult(result);
            expect(terminationDecision.status).toBe(
                TerminationDecisionStatus.ReadyForApproval,
            );
        });

        it("resets an approved decision to READY_FOR_APPROVAL and clears approval-act data after edits", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({
                    status: TerminationDecisionStatus.Approved,
                    approvalActAuthority: "Municipal Council",
                    approvalActNumber: "RA-123/2026",
                    approvalActDate: APPROVAL_ACT_DATE,
                    signatoryName: "Ivan Petrov",
                }),
            );

            // Act
            const result = terminationDecision.updateInitialData(
                buildInitialDataInput({
                    motives: "Updated motives",
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(terminationDecision.status).toBe(
                TerminationDecisionStatus.ReadyForApproval,
            );
            expect(terminationDecision.approvalActAuthority).toBeNull();
            expect(terminationDecision.approvalActNumber).toBeNull();
            expect(terminationDecision.approvalActDate).toBeNull();
            expect(terminationDecision.signatoryName).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects an update once the decision is signed", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status: TerminationDecisionStatus.Signed }),
            );

            // Act
            const result = terminationDecision.updateInitialData(
                buildInitialDataInput(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.terminationDecisionNotEditable,
            );
        });

        it("rejects a missing decision type, factual circumstances and motives", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const input = buildInitialDataInput({
                terminationDecisionType: null,
                factualCircumstances: null,
                motives: null,
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [
                    ["terminationDecisionType"],
                    ["factualCircumstances"],
                    ["motives"],
                ],
            });
        });

        it("rejects a legal basis withdrawn for a repeat procedure", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const input = buildInitialDataInput({
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                terminationLegalBasis: TerminationLegalBasis.Art117_1_3,
                repeatProcedureConditionType:
                    RepeatProcedureConditionType.SameConditionsExceptDeadlines,
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["terminationLegalBasis"]],
            });
        });

        it("rejects the above-threshold legal basis on a below-threshold procedure", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ isForProcedureAboveEuropeanThreshold: false }),
            );
            const input = buildInitialDataInput({
                terminationLegalBasis: TerminationLegalBasis.Art117_2_Sentence2,
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["terminationLegalBasis"]],
            });
        });

        it("rejects the open-procedure-only legal basis on a non-open procedure", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ isForOpenProcedure: false }),
            );
            const input = buildInitialDataInput({
                terminationLegalBasis:
                    TerminationLegalBasis.Art117_1_7_Art115a_1_2_1,
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["terminationLegalBasis"]],
            });
        });

        it("rejects a missing new-procedure block when the type requires it", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const input = buildInitialDataInput({
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndNewProcedure,
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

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

        it("rejects new-procedure data supplied for a terminate-only decision", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const input = buildInitialDataInput({
                terminationDecisionType: TerminationDecisionType.TerminateOnly,
                newProcedureConcessionName: "Should not be here",
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["newProcedureConcessionName"]],
            });
            expect(
                result.error.issues?.some(
                    (issue) =>
                        issue.messageKeyword ===
                        keywords.procedures.errors
                            .terminationNewProcedureDataMustBeEmpty,
                ),
            ).toBe(true);
        });

        it("rejects contract entry conditions supplied when the answer is no", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const input = buildInitialDataInput({
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndNewProcedure,
                newProcedureConcessionName: "Seaside parking concession",
                newProcedureOpeningNoticeType:
                    NewProcedureOpeningNoticeType.NationalNotice,
                hasContractEntryConditions: false,
                contractEntryConditions: [
                    { condition: "Unexpected", term: "1 month" },
                ],
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["contractEntryConditions"]],
            });
        });

        it("rejects an empty approved-changes set for a repeat procedure with changes", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const input = buildInitialDataInput({
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                repeatProcedureConditionType:
                    RepeatProcedureConditionType.WithApprovedChanges,
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [
                    ["openingNoticeChanges"],
                    ["documentationChanges"],
                ],
            });
        });

        it("rejects change rows without a section reference or new text", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const input = buildInitialDataInput({
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                repeatProcedureConditionType:
                    RepeatProcedureConditionType.WithApprovedChanges,
                openingNoticeChanges: [
                    {
                        noticeSectionReference: "",
                        oldText: "24 months",
                        newText: "",
                    },
                ],
                documentationChanges: [
                    {
                        documentSectionReference: "",
                        oldText: "",
                        newText: "",
                    },
                ],
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [
                    ["openingNoticeChanges", 0, "noticeSectionReference"],
                    ["openingNoticeChanges", 0, "newText"],
                    ["documentationChanges", 0, "documentSectionReference"],
                    ["documentationChanges", 0, "newText"],
                ],
            });
            expect(
                result.error.issues?.some(
                    (issue) => issue.path.at(-1) === "oldText",
                ),
            ).toBe(false);
        });

        it("rejects approved changes supplied for the same-conditions repeat option", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const input = buildInitialDataInput({
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                repeatProcedureConditionType:
                    RepeatProcedureConditionType.SameConditionsExceptDeadlines,
                documentationChanges: [
                    {
                        documentSectionReference: "p. 3",
                        oldText: "a",
                        newText: "b",
                    },
                ],
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["openingNoticeChanges"]],
            });
            expect(
                result.error.issues?.some(
                    (issue) =>
                        issue.messageKeyword ===
                        keywords.procedures.errors
                            .terminationChangesMustBeEmpty,
                ),
            ).toBe(true);
        });

        it("rejects a blank additional dispositive item", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const input = buildInitialDataInput({
                additionalDispositiveItems: ["   "],
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["additionalDispositiveItems", 0]],
            });
        });

        it("rejects a termination decision type that is not a known type", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const input = buildInitialDataInput({
                terminationDecisionType: "UNKNOWN_TYPE" as never,
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["terminationDecisionType"]],
            });
        });

        it("requires a termination legal basis", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const input = buildInitialDataInput({
                terminationLegalBasis: null,
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["terminationLegalBasis"]],
            });
        });

        it("rejects a termination legal basis that is not a known basis", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const input = buildInitialDataInput({
                terminationLegalBasis: "UNKNOWN_BASIS" as never,
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["terminationLegalBasis"]],
            });
        });

        it("rejects a new-procedure opening notice type that is not a known type", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const input = buildInitialDataInput({
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndNewProcedure,
                newProcedureOpeningNoticeType: "UNKNOWN_NOTICE" as never,
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["newProcedureOpeningNoticeType"]],
            });
        });

        it("requires contract entry conditions when the new procedure has them but lists none", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const input = buildInitialDataInput({
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndNewProcedure,
                hasContractEntryConditions: true,
                contractEntryConditions: [],
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["contractEntryConditions"]],
            });
        });

        it("rejects repeat-procedure fields on a decision that does not repeat the procedure", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const input = buildInitialDataInput({
                terminationDecisionType: TerminationDecisionType.TerminateOnly,
                repeatProcedureConditionType:
                    RepeatProcedureConditionType.SameConditionsExceptDeadlines,
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["repeatProcedureConditionType"]],
            });
        });

        it("requires a repeat-procedure condition type for a decision that repeats the procedure", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const input = buildInitialDataInput({
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                repeatProcedureConditionType: null,
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["repeatProcedureConditionType"]],
            });
        });

        it("rejects a repeat-procedure condition type that is not a known type", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());
            const input = buildInitialDataInput({
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                repeatProcedureConditionType: "UNKNOWN_CONDITION" as never,
            });

            // Act
            const result = terminationDecision.updateInitialData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["repeatProcedureConditionType"]],
            });
        });
    });
});

describe("TerminationDecision.updateApprovalActData", () => {
    describe("success", () => {
        it("advances SENT_FOR_APPROVAL to APPROVED and stores the approval act", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({
                    status: TerminationDecisionStatus.SentForApproval,
                }),
            );
            const input = buildApprovalActDataInput();

            // Act
            const result = terminationDecision.updateApprovalActData(input);

            // Assert
            expectSuccessResult(result);
            expect(terminationDecision.status).toBe(
                TerminationDecisionStatus.Approved,
            );
            expect(terminationDecision.approvalActAuthority).toBe(
                input.approvalActAuthority,
            );
            expect(terminationDecision.approvalActNumber).toBe(
                input.approvalActNumber,
            );
            expect(terminationDecision.approvalActDate).toEqual(
                input.approvalActDate,
            );
            expect(terminationDecision.signatoryName).toBe(input.signatoryName);
        });

        it("stores only the Bulgarian calendar day of the approval act date", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({
                    status: TerminationDecisionStatus.SentForApproval,
                }),
            );
            const approvalActDate = new Date("2026-06-25T22:30:00.000Z");
            const expectedCalendarDate = new Date("2026-06-26T00:00:00.000Z");

            // Act
            const result = terminationDecision.updateApprovalActData(
                buildApprovalActDataInput({ approvalActDate }),
            );

            // Assert
            expectSuccessResult(result);
            expect(terminationDecision.approvalActDate).toEqual(
                expectedCalendarDate,
            );
        });

        it("accepts an approval act dated today in the first hours of the Bulgarian day", () => {
            // Arrange
            vi.useFakeTimers({ now: new Date("2026-06-25T22:30:00.000Z") });
            const terminationDecision = new TerminationDecision(
                buildProps({
                    status: TerminationDecisionStatus.SentForApproval,
                }),
            );
            const todayInSofia = new Date("2026-06-26T00:00:00.000Z");

            try {
                // Act
                const result = terminationDecision.updateApprovalActData(
                    buildApprovalActDataInput({
                        approvalActDate: todayInSofia,
                    }),
                );

                // Assert
                expectSuccessResult(result);
                expect(terminationDecision.approvalActDate).toEqual(
                    todayInSofia,
                );
            } finally {
                vi.useRealTimers();
            }
        });

        it("keeps an already approved decision in APPROVED when the act is corrected", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status: TerminationDecisionStatus.Approved }),
            );
            const correctedNumber = "RA-999/2026";

            // Act
            const result = terminationDecision.updateApprovalActData(
                buildApprovalActDataInput({
                    approvalActNumber: correctedNumber,
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(terminationDecision.status).toBe(
                TerminationDecisionStatus.Approved,
            );
            expect(terminationDecision.approvalActNumber).toBe(correctedNumber);
        });

        it("keeps a ready-for-sign decision in READY_FOR_SIGN when the act is corrected", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status: TerminationDecisionStatus.ReadyForSign }),
            );
            const correctedNumber = "RA-1000/2026";

            // Act
            const result = terminationDecision.updateApprovalActData(
                buildApprovalActDataInput({
                    approvalActNumber: correctedNumber,
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(terminationDecision.status).toBe(
                TerminationDecisionStatus.ReadyForSign,
            );
            expect(terminationDecision.approvalActNumber).toBe(correctedNumber);
        });
    });

    describe("failure", () => {
        it("rejects the approval act while the decision is only READY_FOR_APPROVAL", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({
                    status: TerminationDecisionStatus.ReadyForApproval,
                }),
            );

            // Act
            const result = terminationDecision.updateApprovalActData(
                buildApprovalActDataInput(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.terminationDecisionNotApproved,
            );
        });

        it("rejects the approval act once the decision is signed", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status: TerminationDecisionStatus.Signed }),
            );

            // Act
            const result = terminationDecision.updateApprovalActData(
                buildApprovalActDataInput(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.terminationDecisionSigned,
            );
        });

        it("rejects a single-word signatory name", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({
                    status: TerminationDecisionStatus.SentForApproval,
                }),
            );

            // Act
            const result = terminationDecision.updateApprovalActData(
                buildApprovalActDataInput({ signatoryName: "Ivan" }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["signatoryName"]],
            });
            expect(
                result.error.issues?.some(
                    (issue) =>
                        issue.messageKeyword ===
                        keywords.procedures.errors.signatoryNameTooFewWords,
                ),
            ).toBe(true);
        });

        it("rejects a missing approval act date", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({
                    status: TerminationDecisionStatus.SentForApproval,
                }),
            );

            // Act
            const result = terminationDecision.updateApprovalActData(
                buildApprovalActDataInput({ approvalActDate: null }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["approvalActDate"]],
            });
        });

        it("rejects an approval act date in the future", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({
                    status: TerminationDecisionStatus.SentForApproval,
                }),
            );

            // Act
            const result = terminationDecision.updateApprovalActData(
                buildApprovalActDataInput({
                    approvalActDate: new Date(Date.now() + 86_400_000),
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["approvalActDate"]],
            });
            expect(
                result.error.issues?.some(
                    (issue) =>
                        issue.messageKeyword ===
                        keywords.procedures.errors
                            .approvalActDateMustNotBeInFuture,
                ),
            ).toBe(true);
        });

        it("rejects an approval act date that is not a valid date", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({
                    status: TerminationDecisionStatus.SentForApproval,
                }),
            );
            const input = buildApprovalActDataInput({
                approvalActDate: new Date("not-a-date"),
            });

            // Act
            const result = terminationDecision.updateApprovalActData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["approvalActDate"]],
            });
        });

        it("requires a signatory name", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({
                    status: TerminationDecisionStatus.SentForApproval,
                }),
            );
            const input = buildApprovalActDataInput({
                signatoryName: null as never,
            });

            // Act
            const result = terminationDecision.updateApprovalActData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["signatoryName"]],
            });
        });

        it("rejects a signatory name without both a first and a last name", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({
                    status: TerminationDecisionStatus.SentForApproval,
                }),
            );
            const input = buildApprovalActDataInput({
                signatoryName: "Ivan",
            });

            // Act
            const result = terminationDecision.updateApprovalActData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["signatoryName"]],
            });
        });
    });
});

describe("TerminationDecision.sign", () => {
    describe("success", () => {
        it("moves a ready-for-sign decision to SIGNED and attaches the signed document", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status: TerminationDecisionStatus.ReadyForSign }),
            );
            const input = {
                signedDocumentId: SIGNED_DOCUMENT_ID,
                decisionNumber: "TD-7/2026",
                decisionDate: DECISION_DATE,
            };

            // Act
            const result = terminationDecision.sign(input);

            // Assert
            expectSuccessResult(result);
            expect(terminationDecision.status).toBe(
                TerminationDecisionStatus.Signed,
            );
            expect(
                terminationDecision.signedTerminationDecisionDocumentId,
            ).toBe(input.signedDocumentId);
            expect(terminationDecision.decisionNumber).toBe(
                input.decisionNumber,
            );
            expect(terminationDecision.decisionDate).toBe(input.decisionDate);
        });
    });

    describe("failure", () => {
        it.each([
            TerminationDecisionStatus.Draft,
            TerminationDecisionStatus.ReadyForApproval,
            TerminationDecisionStatus.SentForApproval,
            TerminationDecisionStatus.Approved,
            TerminationDecisionStatus.Signed,
        ])("rejects signing when the decision is in %s", (status) => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status }),
            );

            // Act
            const result = terminationDecision.sign({
                signedDocumentId: SIGNED_DOCUMENT_ID,
                decisionNumber: "TD-7/2026",
                decisionDate: DECISION_DATE,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.terminationDecisionCannotBeSigned,
            );
        });

        it("rejects a decision date in the future", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status: TerminationDecisionStatus.ReadyForSign }),
            );
            const futureDate = new Date(Date.now() + 86_400_000);

            // Act
            const result = terminationDecision.sign({
                signedDocumentId: SIGNED_DOCUMENT_ID,
                decisionNumber: "TD-7/2026",
                decisionDate: futureDate,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["decisionDate"]],
            });
            expect(
                result.error.issues?.some(
                    (issue) =>
                        issue.messageKeyword ===
                        keywords.procedures.errors
                            .decisionDateMustNotBeInFuture,
                ),
            ).toBe(true);
        });

        it("rejects a missing decision number", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status: TerminationDecisionStatus.ReadyForSign }),
            );

            // Act
            const result = terminationDecision.sign({
                signedDocumentId: SIGNED_DOCUMENT_ID,
                decisionNumber: null,
                decisionDate: DECISION_DATE,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["decisionNumber"]],
            });
            expect(
                result.error.issues?.some(
                    (issue) =>
                        issue.messageKeyword === validation.keywords.required,
                ),
            ).toBe(true);
        });

        it("requires a decision date", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status: TerminationDecisionStatus.ReadyForSign }),
            );
            const input = {
                signedDocumentId: SIGNED_DOCUMENT_ID,
                decisionNumber: "TD-7/2026",
                decisionDate: null as never,
            };

            // Act
            const result = terminationDecision.sign(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["decisionDate"]],
            });
        });

        it("rejects a decision date that is not a valid date", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status: TerminationDecisionStatus.ReadyForSign }),
            );
            const input = {
                signedDocumentId: SIGNED_DOCUMENT_ID,
                decisionNumber: "TD-7/2026",
                decisionDate: new Date("not-a-date"),
            };

            // Act
            const result = terminationDecision.sign(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["decisionDate"]],
            });
        });
    });
});

describe("TerminationDecision.ensureCanGenerateDocument", () => {
    describe("success", () => {
        it("allows the council approval document from READY_FOR_APPROVAL", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({
                    status: TerminationDecisionStatus.ReadyForApproval,
                }),
            );

            // Act
            const result = terminationDecision.ensureCanGenerateDocument(
                TerminationDecisionDocumentType.CouncilApproval,
            );

            // Assert
            expectSuccessResult(result);
        });

        it.each([
            TerminationDecisionStatus.Approved,
            TerminationDecisionStatus.ReadyForSign,
        ])("allows the concedent signature document in %s", (status) => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status }),
            );

            // Act
            const result = terminationDecision.ensureCanGenerateDocument(
                TerminationDecisionDocumentType.ConcedentSignature,
            );

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects the council approval document while still a draft", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(buildProps());

            // Act
            const result = terminationDecision.ensureCanGenerateDocument(
                TerminationDecisionDocumentType.CouncilApproval,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .terminationDecisionNotReadyForApproval,
            );
        });

        it("rejects the concedent signature document before approval", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({
                    status: TerminationDecisionStatus.SentForApproval,
                }),
            );

            // Act
            const result = terminationDecision.ensureCanGenerateDocument(
                TerminationDecisionDocumentType.ConcedentSignature,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.terminationDecisionNotApproved,
            );
        });

        it("rejects any document once the decision is signed", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status: TerminationDecisionStatus.Signed }),
            );

            // Act
            const result = terminationDecision.ensureCanGenerateDocument(
                TerminationDecisionDocumentType.ConcedentSignature,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.terminationDecisionSigned,
            );
        });
    });
});

describe("TerminationDecision.markSentForApproval", () => {
    describe("success", () => {
        it("moves READY_FOR_APPROVAL to SENT_FOR_APPROVAL", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({
                    status: TerminationDecisionStatus.ReadyForApproval,
                }),
            );

            // Act
            terminationDecision.markSentForApproval();

            // Assert
            expect(terminationDecision.status).toBe(
                TerminationDecisionStatus.SentForApproval,
            );
        });

        it("leaves an approved decision untouched", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status: TerminationDecisionStatus.Approved }),
            );

            // Act
            terminationDecision.markSentForApproval();

            // Assert
            expect(terminationDecision.status).toBe(
                TerminationDecisionStatus.Approved,
            );
        });
    });
});

describe("TerminationDecision.markReadyForSign", () => {
    describe("success", () => {
        it("moves APPROVED to READY_FOR_SIGN", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status: TerminationDecisionStatus.Approved }),
            );

            // Act
            terminationDecision.markReadyForSign();

            // Assert
            expect(terminationDecision.status).toBe(
                TerminationDecisionStatus.ReadyForSign,
            );
        });

        it.each([
            TerminationDecisionStatus.Draft,
            TerminationDecisionStatus.ReadyForApproval,
            TerminationDecisionStatus.SentForApproval,
            TerminationDecisionStatus.Signed,
        ])("leaves a decision in %s untouched", (status) => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status }),
            );

            // Act
            terminationDecision.markReadyForSign();

            // Assert
            expect(terminationDecision.status).toBe(status);
        });
    });
});

describe("TerminationDecision.ensureSigned", () => {
    describe("success", () => {
        it("accepts a signed decision", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status: TerminationDecisionStatus.Signed }),
            );

            // Act
            const result = terminationDecision.ensureSigned();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects a decision that is only approved", () => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status: TerminationDecisionStatus.Approved }),
            );

            // Act
            const result = terminationDecision.ensureSigned();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.terminationDecisionNotSigned,
            );
        });
    });
});

describe("TerminationDecision.ensureDeletable", () => {
    describe("success", () => {
        it.each([
            TerminationDecisionStatus.Draft,
            TerminationDecisionStatus.ReadyForApproval,
            TerminationDecisionStatus.SentForApproval,
        ])("allows deleting a decision in %s", (status) => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status }),
            );

            // Act
            const result = terminationDecision.ensureDeletable();

            // Assert
            expectSuccessResult(result);
            expect(terminationDecision.isDeletable).toBe(true);
        });
    });

    describe("failure", () => {
        it.each([
            TerminationDecisionStatus.Approved,
            TerminationDecisionStatus.ReadyForSign,
            TerminationDecisionStatus.Signed,
        ])("rejects deleting a decision in %s", (status) => {
            // Arrange
            const terminationDecision = new TerminationDecision(
                buildProps({ status }),
            );

            // Act
            const result = terminationDecision.ensureDeletable();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.terminationDecisionNotDeletable,
            );
            expect(terminationDecision.isDeletable).toBe(false);
        });
    });
});
