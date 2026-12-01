import { afterEach, describe, expect, it, vi } from "vitest";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import { validation } from "@/building-blocks/domain/validation";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import {
    OpeningDecision,
    type OpeningDecisionProps,
    type UpdateOpeningDecisionApprovalActDataInput,
    type UpdateOpeningDecisionInitialDataInput,
} from "../../domain/opening-decision";
import { OpeningDecisionAnnouncementType } from "../../domain/opening-decision-announcement-type";
import { OpeningDecisionDocumentType } from "../../domain/opening-decision-document-type";
import { OpeningDecisionStatus } from "../../domain/opening-decision-status";

const VALID_PROCEDURE_ID = "019ee082-1de6-7000-a92b-01af505a2bb6";
const APPROVAL_ACT_DATE = new Date("2026-06-25T12:00:00.000Z");

function buildProps(
    overrides: Partial<OpeningDecisionProps> = {},
): OpeningDecisionProps {
    return {
        id: "019ee082-2000-7000-a92b-02af505a2bb6",
        procedureId: VALID_PROCEDURE_ID,
        isForProcedureAboveEuropeanThreshold: false,
        status: OpeningDecisionStatus.Draft,
        announcementType: OpeningDecisionAnnouncementType.National,
        additionalLegalBasis: null,
        hasEntryConditions: false,
        entryConditions: [],
        additionalOperativeClauses: [],
        approvalActAuthority: null,
        approvalActNumber: null,
        approvalActDate: null,
        signatoryName: null,
        signedOpeningDecisionDocumentId: null,
        decisionNumber: null,
        decisionDate: null,
        ...overrides,
    };
}

function buildInitialDataInput(
    overrides: Partial<UpdateOpeningDecisionInitialDataInput> = {},
): UpdateOpeningDecisionInitialDataInput {
    return {
        announcementType: OpeningDecisionAnnouncementType.National,
        additionalLegalBasis: null,
        hasEntryConditions: false,
        entryConditions: [],
        additionalOperativeClauses: [],
        ...overrides,
    };
}

function buildApprovalActDataInput(
    overrides: Partial<UpdateOpeningDecisionApprovalActDataInput> = {},
): UpdateOpeningDecisionApprovalActDataInput {
    return {
        approvalActAuthority: "Municipal Council",
        approvalActNumber: "RA-123/2026",
        approvalActDate: APPROVAL_ACT_DATE,
        signatoryName: "Ivan Petrov",
        ...overrides,
    };
}

describe("OpeningDecision.create", () => {
    describe("success", () => {
        it("defaults the announcement type to NATIONAL and status to DRAFT below the european threshold", () => {
            // Arrange
            const input = {
                procedureId: VALID_PROCEDURE_ID,
                isForProcedureAboveEuropeanThreshold: false,
            };

            // Act
            const result = OpeningDecision.create(input);

            // Assert
            expectSuccessResult(result);
            const { openingDecision } = result.value;
            expect(openingDecision.procedureId).toBe(input.procedureId);
            expect(openingDecision.isForProcedureAboveEuropeanThreshold).toBe(
                false,
            );
            expect(openingDecision.status).toBe(OpeningDecisionStatus.Draft);
            expect(openingDecision.announcementType).toBe(
                OpeningDecisionAnnouncementType.National,
            );
            expect(openingDecision.hasEntryConditions).toBeNull();
            expect(openingDecision.entryConditions).toEqual([]);
            expect(openingDecision.additionalOperativeClauses).toEqual([]);
            expect(openingDecision.approvalActNumber).toBeNull();
            expect(openingDecision.signatoryName).toBeNull();
        });

        it("leaves the announcement type unset above the european threshold", () => {
            // Arrange
            const input = {
                procedureId: VALID_PROCEDURE_ID,
                isForProcedureAboveEuropeanThreshold: true,
            };

            // Act
            const result = OpeningDecision.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.openingDecision.announcementType).toBeNull();
            expect(
                result.value.openingDecision
                    .isForProcedureAboveEuropeanThreshold,
            ).toBe(true);
        });
    });

    describe("failure", () => {
        it("rejects a procedure id that is not a uuid", () => {
            // Arrange
            const input = {
                procedureId: "not-a-uuid",
                isForProcedureAboveEuropeanThreshold: false,
            };

            // Act
            const result = OpeningDecision.create(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureId"]],
            });
        });
    });
});

describe("OpeningDecision.updateInitialData", () => {
    describe("success", () => {
        it("applies the initial data and advances a draft decision to READY_FOR_APPROVAL", () => {
            // Arrange
            const openingDecision = new OpeningDecision(buildProps());
            const input = buildInitialDataInput({
                additionalLegalBasis: "Additional legal basis text",
                hasEntryConditions: true,
                entryConditions: [
                    { conditionText: "Condition one", term: "30 days" },
                ],
                additionalOperativeClauses: ["First clause", "Second clause"],
            });

            // Act
            const result = openingDecision.updateInitialData(input);

            // Assert
            expectSuccessResult(result);
            expect(openingDecision.additionalLegalBasis).toBe(
                "Additional legal basis text",
            );
            expect(openingDecision.hasEntryConditions).toBe(true);
            expect(openingDecision.entryConditions).toEqual(
                input.entryConditions,
            );
            expect(openingDecision.additionalOperativeClauses).toEqual([
                "First clause",
                "Second clause",
            ]);
            expect(openingDecision.status).toBe(
                OpeningDecisionStatus.ReadyForApproval,
            );
        });

        it("keeps the status READY_FOR_APPROVAL when edited again", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({
                    status: OpeningDecisionStatus.ReadyForApproval,
                }),
            );

            // Act
            const result = openingDecision.updateInitialData(
                buildInitialDataInput(),
            );

            // Assert
            expectSuccessResult(result);
            expect(openingDecision.status).toBe(
                OpeningDecisionStatus.ReadyForApproval,
            );
        });

        it("resets a decision already sent for approval to READY_FOR_APPROVAL", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.SentForApproval }),
            );

            // Act
            const result = openingDecision.updateInitialData(
                buildInitialDataInput(),
            );

            // Assert
            expectSuccessResult(result);
            expect(openingDecision.status).toBe(
                OpeningDecisionStatus.ReadyForApproval,
            );
        });

        it("resets an approved decision to READY_FOR_APPROVAL and clears approval-act data after edits", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({
                    status: OpeningDecisionStatus.Approved,
                    approvalActAuthority: "Municipal Council",
                    approvalActNumber: "RA-123/2026",
                    approvalActDate: new Date("2026-06-25T00:00:00.000Z"),
                    signatoryName: "Ivan Petrov",
                }),
            );
            const additionalLegalBasis = "Revised legal basis";

            // Act
            const result = openingDecision.updateInitialData(
                buildInitialDataInput({ additionalLegalBasis }),
            );

            // Assert
            expectSuccessResult(result);
            expect(openingDecision.additionalLegalBasis).toBe(
                additionalLegalBasis,
            );
            expect(openingDecision.status).toBe(
                OpeningDecisionStatus.ReadyForApproval,
            );
            expect(openingDecision.approvalActAuthority).toBeNull();
            expect(openingDecision.approvalActNumber).toBeNull();
            expect(openingDecision.approvalActDate).toBeNull();
            expect(openingDecision.signatoryName).toBeNull();
        });

        it("resets a ready-for-sign decision to READY_FOR_APPROVAL after edits", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.ReadyForSign }),
            );

            // Act
            const result = openingDecision.updateInitialData(
                buildInitialDataInput(),
            );

            // Assert
            expectSuccessResult(result);
            expect(openingDecision.status).toBe(
                OpeningDecisionStatus.ReadyForApproval,
            );
        });
    });

    describe("failure", () => {
        it("rejects editing once the decision is signed", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.Signed }),
            );

            // Act
            const result = openingDecision.updateInitialData(
                buildInitialDataInput({
                    additionalLegalBasis: "New legal basis",
                }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.openingDecisionNotEditable,
            );
            expect(openingDecision.additionalLegalBasis).toBeNull();
        });

        it("requires the announcement type when it is unset", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ isForProcedureAboveEuropeanThreshold: true }),
            );

            // Act
            const result = openingDecision.updateInitialData(
                buildInitialDataInput({ announcementType: null }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["announcementType"]],
            });
        });

        it("rejects an announcement type not allowed for the threshold", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ isForProcedureAboveEuropeanThreshold: false }),
            );

            // Act
            const result = openingDecision.updateInitialData(
                buildInitialDataInput({
                    announcementType:
                        OpeningDecisionAnnouncementType.ConcessionNotice,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["announcementType"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .announcementTypeNotAllowedForThreshold,
            );
            expect(openingDecision.announcementType).toBe(
                OpeningDecisionAnnouncementType.National,
            );
        });

        it("rejects an announcement type outside the known types", () => {
            // Arrange
            const openingDecision = new OpeningDecision(buildProps());
            const unknownAnnouncementType =
                "UNKNOWN_TYPE" as OpeningDecisionAnnouncementType;

            // Act
            const result = openingDecision.updateInitialData(
                buildInitialDataInput({
                    announcementType: unknownAnnouncementType,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["announcementType"]],
            });
            expect(openingDecision.announcementType).toBe(
                OpeningDecisionAnnouncementType.National,
            );
        });

        it("requires the has-entry-conditions flag", () => {
            // Arrange
            const openingDecision = new OpeningDecision(buildProps());

            // Act
            const result = openingDecision.updateInitialData(
                buildInitialDataInput({ hasEntryConditions: null }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["hasEntryConditions"]],
            });
        });

        it("requires at least one row when hasEntryConditions is true", () => {
            // Arrange
            const openingDecision = new OpeningDecision(buildProps());

            // Act
            const result = openingDecision.updateInitialData(
                buildInitialDataInput({
                    hasEntryConditions: true,
                    entryConditions: [],
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["entryConditions"]],
            });
            expect(result.error.issues?.[0]?.messageKeyword).toBe(
                validation.keywords.required,
            );
        });

        it("rejects entry conditions present when hasEntryConditions is false", () => {
            // Arrange
            const openingDecision = new OpeningDecision(buildProps());

            // Act
            const result = openingDecision.updateInitialData(
                buildInitialDataInput({
                    hasEntryConditions: false,
                    entryConditions: [
                        { conditionText: "Condition one", term: "30 days" },
                    ],
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["entryConditions"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.entryConditionsMustBeEmpty,
            );
        });

        it("rejects an entry-condition row missing its term", () => {
            // Arrange
            const openingDecision = new OpeningDecision(buildProps());

            // Act
            const result = openingDecision.updateInitialData(
                buildInitialDataInput({
                    hasEntryConditions: true,
                    entryConditions: [
                        { conditionText: "Condition one", term: "" },
                    ],
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["entryConditions", 0, "term"]],
            });
        });

        it("rejects an entry-condition row whose content exceeds the maximum length", () => {
            // Arrange
            const openingDecision = new OpeningDecision(buildProps());
            const tooLong = "x".repeat(4001);

            // Act
            const result = openingDecision.updateInitialData(
                buildInitialDataInput({
                    hasEntryConditions: true,
                    entryConditions: [
                        { conditionText: tooLong, term: tooLong },
                    ],
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [
                    ["entryConditions", 0, "conditionText"],
                    ["entryConditions", 0, "term"],
                ],
            });
        });

        it("rejects additional legal basis longer than the maximum", () => {
            // Arrange
            const openingDecision = new OpeningDecision(buildProps());

            // Act
            const result = openingDecision.updateInitialData(
                buildInitialDataInput({
                    additionalLegalBasis: "x".repeat(501),
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["additionalLegalBasis"]],
            });
        });
    });
});

describe("OpeningDecision.updateApprovalActData", () => {
    describe("success", () => {
        it("applies the approval act data for a decision sent for approval", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.SentForApproval }),
            );

            // Act
            const result = openingDecision.updateApprovalActData(
                buildApprovalActDataInput(),
            );

            // Assert
            expectSuccessResult(result);
            expect(openingDecision.status).toBe(OpeningDecisionStatus.Approved);
            expect(openingDecision.approvalActAuthority).toBe(
                "Municipal Council",
            );
            expect(openingDecision.approvalActNumber).toBe("RA-123/2026");
            expect(openingDecision.approvalActDate).toEqual(APPROVAL_ACT_DATE);
            expect(openingDecision.signatoryName).toBe("Ivan Petrov");
        });

        it("re-applies the approval act data and keeps the status when already approved", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({
                    status: OpeningDecisionStatus.Approved,
                    approvalActNumber: "RA-1/2026",
                }),
            );

            // Act
            const result = openingDecision.updateApprovalActData(
                buildApprovalActDataInput({
                    approvalActNumber: "RA-2/2026",
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(openingDecision.status).toBe(OpeningDecisionStatus.Approved);
            expect(openingDecision.approvalActNumber).toBe("RA-2/2026");
        });

        it("corrects the approval act data and keeps the status once ready for sign", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({
                    status: OpeningDecisionStatus.ReadyForSign,
                    approvalActNumber: "RA-1/2026",
                }),
            );

            // Act
            const result = openingDecision.updateApprovalActData(
                buildApprovalActDataInput({
                    approvalActNumber: "RA-2/2026",
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(openingDecision.status).toBe(
                OpeningDecisionStatus.ReadyForSign,
            );
            expect(openingDecision.approvalActNumber).toBe("RA-2/2026");
        });
    });

    describe("failure", () => {
        it("rejects filling approval act data before the decision is sent for approval", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({
                    status: OpeningDecisionStatus.ReadyForApproval,
                }),
            );

            // Act
            const result = openingDecision.updateApprovalActData(
                buildApprovalActDataInput(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.openingDecisionNotApproved,
            );
            expect(openingDecision.approvalActNumber).toBeNull();
        });

        it("requires the approval act fields and the signatory name", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.SentForApproval }),
            );

            // Act
            const result = openingDecision.updateApprovalActData(
                buildApprovalActDataInput({
                    approvalActAuthority: null,
                    approvalActNumber: null,
                    approvalActDate: null,
                    signatoryName: null,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [
                    ["approvalActAuthority"],
                    ["approvalActNumber"],
                    ["approvalActDate"],
                    ["signatoryName"],
                ],
            });
        });

        it("rejects editing approval act data once the decision is signed", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({
                    status: OpeningDecisionStatus.Signed,
                    approvalActNumber: "RA-1/2026",
                }),
            );

            // Act
            const result = openingDecision.updateApprovalActData(
                buildApprovalActDataInput({
                    approvalActNumber: "RA-2/2026",
                }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.openingDecisionSigned,
            );
            expect(openingDecision.approvalActNumber).toBe("RA-1/2026");
        });

        it("rejects a signatory name with fewer than two words", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.SentForApproval }),
            );

            // Act
            const result = openingDecision.updateApprovalActData(
                buildApprovalActDataInput({ signatoryName: "Иван" }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["signatoryName"]],
            });
            expect(result.error.issues?.[0]?.messageKeyword).toBe(
                keywords.procedures.errors.signatoryNameTooFewWords,
            );
        });
    });
});

describe("OpeningDecision.ensureCanGenerateDocument", () => {
    describe("success", () => {
        it.each([
            OpeningDecisionStatus.ReadyForApproval,
            OpeningDecisionStatus.SentForApproval,
            OpeningDecisionStatus.Approved,
        ])(
            "allows generating the preliminary-control document above the threshold in %s",
            (status) => {
                // Arrange
                const openingDecision = new OpeningDecision(
                    buildProps({
                        status,
                        isForProcedureAboveEuropeanThreshold: true,
                    }),
                );

                // Act
                const result = openingDecision.ensureCanGenerateDocument(
                    OpeningDecisionDocumentType.PreliminaryControl,
                );

                // Assert
                expectSuccessResult(result);
            },
        );

        it.each([
            OpeningDecisionStatus.Approved,
            OpeningDecisionStatus.ReadyForSign,
        ])(
            "allows generating the concedent-signature document in %s",
            (status) => {
                // Arrange
                const openingDecision = new OpeningDecision(
                    buildProps({ status }),
                );

                // Act
                const result = openingDecision.ensureCanGenerateDocument(
                    OpeningDecisionDocumentType.ConcedentSignature,
                );

                // Assert
                expectSuccessResult(result);
            },
        );
    });

    describe("failure", () => {
        it("rejects generating the council-approval document while still in draft", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.Draft }),
            );

            // Act
            const result = openingDecision.ensureCanGenerateDocument(
                OpeningDecisionDocumentType.CouncilApproval,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.openingDecisionNotReadyForApproval,
            );
        });

        it("rejects generating the preliminary-control document below the threshold", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({
                    status: OpeningDecisionStatus.ReadyForApproval,
                    isForProcedureAboveEuropeanThreshold: false,
                }),
            );

            // Act
            const result = openingDecision.ensureCanGenerateDocument(
                OpeningDecisionDocumentType.PreliminaryControl,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .preliminaryControlNotAllowedBelowThreshold,
            );
        });

        it("rejects generating the concedent-signature document before approval", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.SentForApproval }),
            );

            // Act
            const result = openingDecision.ensureCanGenerateDocument(
                OpeningDecisionDocumentType.ConcedentSignature,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.openingDecisionNotApproved,
            );
        });

        it("rejects generating any document once the decision is signed", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.Signed }),
            );

            // Act
            const result = openingDecision.ensureCanGenerateDocument(
                OpeningDecisionDocumentType.PreliminaryControl,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.openingDecisionSigned,
            );
        });
    });
});

describe("OpeningDecision.markSentForApproval", () => {
    describe("success", () => {
        it("advances a ready-for-approval decision to sent-for-approval", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.ReadyForApproval }),
            );

            // Act
            openingDecision.markSentForApproval();

            // Assert
            expect(openingDecision.status).toBe(
                OpeningDecisionStatus.SentForApproval,
            );
        });

        it("leaves an already-approved decision unchanged", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.Approved }),
            );

            // Act
            openingDecision.markSentForApproval();

            // Assert
            expect(openingDecision.status).toBe(OpeningDecisionStatus.Approved);
        });
    });
});

describe("OpeningDecision.markReadyForSign", () => {
    describe("success", () => {
        it("advances an approved decision to ready-for-sign", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.Approved }),
            );

            // Act
            openingDecision.markReadyForSign();

            // Assert
            expect(openingDecision.status).toBe(
                OpeningDecisionStatus.ReadyForSign,
            );
        });

        it.each([
            OpeningDecisionStatus.Draft,
            OpeningDecisionStatus.ReadyForApproval,
            OpeningDecisionStatus.SentForApproval,
            OpeningDecisionStatus.Signed,
        ])(
            "leaves the status untouched when the decision is in %s",
            (status) => {
                // Arrange
                const openingDecision = new OpeningDecision(
                    buildProps({ status }),
                );

                // Act
                openingDecision.markReadyForSign();

                // Assert
                expect(openingDecision.status).toBe(status);
            },
        );
    });
});

const SIGNED_DOCUMENT_ID = "019ee082-3000-7000-a92b-03af505a2bb6";
const DECISION_DATE = new Date("2026-07-01T09:00:00.000Z");

function buildSignInput(
    overrides: Partial<{
        signedDocumentId: string;
        decisionNumber: string | null;
        decisionDate: Date | null;
    }> = {},
) {
    return {
        signedDocumentId: SIGNED_DOCUMENT_ID,
        decisionNumber: "OD-42/2026",
        decisionDate: DECISION_DATE,
        ...overrides,
    };
}

describe("OpeningDecision.sign", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    describe("success", () => {
        it("records the signed document and decision details and advances a ready-for-sign decision to SIGNED", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.ReadyForSign }),
            );
            const input = buildSignInput();

            // Act
            const result = openingDecision.sign(input);

            // Assert
            expectSuccessResult(result);
            expect(openingDecision.status).toBe(OpeningDecisionStatus.Signed);
            expect(openingDecision.signedOpeningDecisionDocumentId).toBe(
                input.signedDocumentId,
            );
            expect(openingDecision.decisionNumber).toBe(input.decisionNumber);
            expect(openingDecision.decisionDate).toEqual(input.decisionDate);
        });

        it("accepts today's decision date entered just after midnight in Sofia", () => {
            // Arrange
            vi.useFakeTimers();
            vi.setSystemTime(new Date("2026-10-04T21:30:00.000Z"));
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.ReadyForSign }),
            );
            const todayInSofia = new Date("2026-10-05T00:00:00.000Z");

            // Act
            const result = openingDecision.sign(
                buildSignInput({ decisionDate: todayInSofia }),
            );

            // Assert
            expectSuccessResult(result);
            expect(openingDecision.decisionDate).toEqual(todayInSofia);
        });
    });

    describe("failure", () => {
        it.each([
            OpeningDecisionStatus.Draft,
            OpeningDecisionStatus.ReadyForApproval,
            OpeningDecisionStatus.SentForApproval,
            OpeningDecisionStatus.Approved,
            OpeningDecisionStatus.Signed,
        ])("rejects signing when the decision is in %s", (status) => {
            // Arrange
            const openingDecision = new OpeningDecision(buildProps({ status }));

            // Act
            const result = openingDecision.sign(buildSignInput());

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.openingDecisionCannotBeSigned,
            );
            expect(openingDecision.signedOpeningDecisionDocumentId).toBeNull();
        });

        it("rejects a decision date that is not a valid date", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.ReadyForSign }),
            );

            // Act
            const result = openingDecision.sign(
                buildSignInput({ decisionDate: new Date("not-a-date") }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["decisionDate"]],
            });
            expect(openingDecision.signedOpeningDecisionDocumentId).toBeNull();
        });

        it("rejects a signed document id that is not a uuid", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.ReadyForSign }),
            );

            // Act
            const result = openingDecision.sign(
                buildSignInput({ signedDocumentId: "not-a-uuid" }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["signedDocumentId"]],
            });
            expect(openingDecision.status).toBe(
                OpeningDecisionStatus.ReadyForSign,
            );
        });

        it("requires the decision number and the decision date", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.ReadyForSign }),
            );

            // Act
            const result = openingDecision.sign(
                buildSignInput({ decisionNumber: null, decisionDate: null }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["decisionNumber"], ["decisionDate"]],
            });
        });

        it("rejects a decision number longer than the maximum", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.ReadyForSign }),
            );

            // Act
            const result = openingDecision.sign(
                buildSignInput({ decisionNumber: "x".repeat(26) }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["decisionNumber"]],
            });
        });

        it("rejects a decision date in the future", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.ReadyForSign }),
            );

            // Act
            const result = openingDecision.sign(
                buildSignInput({ decisionDate: new Date("2999-01-01") }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["decisionDate"]],
            });
            expect(result.error.issues?.[0]?.messageKeyword).toBe(
                keywords.procedures.errors.decisionDateMustNotBeInFuture,
            );
        });
    });
});

describe("OpeningDecision signed lock", () => {
    describe("failure", () => {
        it("rejects updating the approval act data once the decision is signed", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.Signed }),
            );

            // Act
            const result = openingDecision.updateApprovalActData(
                buildApprovalActDataInput(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.openingDecisionSigned,
            );
        });
    });

    describe("success", () => {
        it("leaves a signed decision unchanged when marked as sent for approval", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.Signed }),
            );

            // Act
            openingDecision.markSentForApproval();

            // Assert
            expect(openingDecision.status).toBe(OpeningDecisionStatus.Signed);
        });
    });
});

describe("OpeningDecision.ensureSigned", () => {
    describe("success", () => {
        it("passes for a signed opening decision", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.Signed }),
            );

            // Act
            const result = openingDecision.ensureSigned();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects an opening decision that is not yet signed", () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ status: OpeningDecisionStatus.Approved }),
            );

            // Act
            const result = openingDecision.ensureSigned();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.openingDecisionNotSigned,
            );
        });
    });
});
