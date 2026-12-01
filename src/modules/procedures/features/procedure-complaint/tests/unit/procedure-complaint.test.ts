import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { ComplainantType } from "../../domain/complainant-type";
import {
    type ComplaintAdditionalDocumentProps,
    complaintAdditionalDocumentsMaxCount,
} from "../../domain/complaint-additional-document";
import { ComplaintReviewBody } from "../../domain/complaint-review-body";
import { ComplaintSubject } from "../../domain/complaint-subject";
import {
    type AddProcedureComplaintDecisionInput,
    type FillProcedureComplaintInput,
    ProcedureComplaint,
    type ProcedureComplaintProps,
} from "../../domain/procedure-complaint";
import type { ProcedureComplaintDecisionProps } from "../../domain/procedure-complaint-decision";
import { ProcedureComplaintDecisionType } from "../../domain/procedure-complaint-decision-type";
import { ProcedureComplaintStatus } from "../../domain/procedure-complaint-status";

// A fixed clock so the "not in the future" rules are asserted against a known
// Bulgarian calendar day rather than the day the suite happens to run.
const NOW = new Date("2026-06-25T09:00:00.000Z");
const TODAY = new Date("2026-06-25T00:00:00.000Z");
const YESTERDAY = new Date("2026-06-24T00:00:00.000Z");
const TWO_DAYS_AGO = new Date("2026-06-23T00:00:00.000Z");
const TOMORROW = new Date("2026-06-26T00:00:00.000Z");

const complaintId = "019ee082-1de6-7000-a92b-01af505a2bb7";
const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const complaintDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc1";
const additionalDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc2";
const secondAdditionalDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc4";
const thirdAdditionalDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc5";
const decisionId = "019ee082-1de6-7000-a92b-01af505a2bd0";
const rulingId = "019ee082-1de6-7000-a92b-01af505a2bd1";
const decisionDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc3";
const rulingDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc6";
const newDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc7";

function uuidAt(index: number): string {
    return `019ee082-1de6-7000-a92b-${index.toString(16).padStart(12, "0")}`;
}

function buildAdditionalDocumentProps(
    documentId: string,
): ComplaintAdditionalDocumentProps {
    return {
        id: `${documentId.slice(0, -1)}f`,
        procedureComplaintId: complaintId,
        documentId,
    };
}

function buildDecisionProps(
    overrides: Partial<ProcedureComplaintDecisionProps> = {},
): ProcedureComplaintDecisionProps {
    return {
        id: decisionId,
        procedureComplaintId: complaintId,
        type: ProcedureComplaintDecisionType.Decision,
        reviewBody: ComplaintReviewBody.Cpc,
        decisionNumber: "123",
        decisionDate: YESTERDAY,
        documentId: decisionDocumentId,
        ...overrides,
    };
}

function buildRulingProps(): ProcedureComplaintDecisionProps {
    return buildDecisionProps({
        id: rulingId,
        type: ProcedureComplaintDecisionType.Ruling,
        decisionNumber: "124",
        documentId: rulingDocumentId,
    });
}

function buildComplaintProps(
    overrides: Partial<ProcedureComplaintProps> = {},
): ProcedureComplaintProps {
    return {
        id: complaintId,
        procedureId,
        status: ProcedureComplaintStatus.Draft,
        complainantType: null,
        complainantName: null,
        complainantRepresentative: null,
        isParticipant: null,
        complaintRegNumber: null,
        complaintSubmitDate: null,
        complaintReceiptDate: null,
        reviewBody: null,
        complaintSubject: [],
        complaintDocumentId: null,
        additionalDocuments: [],
        decisions: [],
        ...overrides,
    };
}

function buildComplaint(
    overrides: Partial<ProcedureComplaintProps> = {},
): ProcedureComplaint {
    return new ProcedureComplaint(buildComplaintProps(overrides));
}

function buildPublishedComplaint(
    overrides: Partial<ProcedureComplaintProps> = {},
): ProcedureComplaint {
    return buildComplaint({
        status: ProcedureComplaintStatus.Published,
        complaintReceiptDate: TWO_DAYS_AGO,
        complaintDocumentId,
        ...overrides,
    });
}

function buildFillInput(
    overrides: Partial<FillProcedureComplaintInput> = {},
): FillProcedureComplaintInput {
    return {
        complainantType: ComplainantType.NaturalPerson,
        complainantName: "Иван Петров Георгиев",
        complainantRepresentative: null,
        isParticipant: true,
        complaintRegNumber: "ВХ-123/2026",
        complaintSubmitDate: YESTERDAY,
        complaintReceiptDate: TODAY,
        reviewBody: ComplaintReviewBody.Cpc,
        complaintSubject: [ComplaintSubject.OpeningDecision],
        complaintDocumentId,
        additionalDocumentIds: [],
        ...overrides,
    };
}

function buildDecisionInput(
    overrides: Partial<AddProcedureComplaintDecisionInput> = {},
): AddProcedureComplaintDecisionInput {
    return {
        type: ProcedureComplaintDecisionType.Decision,
        reviewBody: ComplaintReviewBody.Sac,
        decisionNumber: "4567",
        decisionDate: YESTERDAY,
        documentId: newDocumentId,
        ...overrides,
    };
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
});

afterEach(() => {
    vi.useRealTimers();
});

describe("ProcedureComplaint.create", () => {
    describe("success", () => {
        it("writes an empty draft against the procedure", () => {
            // Arrange & Act
            const result = ProcedureComplaint.create({ procedureId });

            // Assert
            expectSuccessResult(result);
            const { procedureComplaint } = result.value;
            expect(procedureComplaint.procedureId).toBe(procedureId);
            expect(procedureComplaint.status).toBe(
                ProcedureComplaintStatus.Draft,
            );
            expect(procedureComplaint.complainantType).toBeNull();
            expect(procedureComplaint.complaintRegNumber).toBeNull();
            expect(procedureComplaint.complaintSubject).toEqual([]);
            expect(procedureComplaint.complaintDocumentId).toBeNull();
            expect(procedureComplaint.additionalDocuments).toEqual([]);
            expect(procedureComplaint.decisions).toEqual([]);
        });
    });

    describe("failure", () => {
        it("rejects a procedure id that is not a uuid", () => {
            // Arrange
            const invalidProcedureId = "not-a-uuid";

            // Act
            const result = ProcedureComplaint.create({
                procedureId: invalidProcedureId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureId"]],
            });
        });
    });
});

describe("ProcedureComplaint.fill", () => {
    describe("success", () => {
        it("stores every field of sections I-III and moves the complaint from draft to filled", () => {
            // Arrange
            const complaint = buildComplaint();
            const input = buildFillInput({
                additionalDocumentIds: [additionalDocumentId],
            });

            // Act
            const result = complaint.fill(input);

            // Assert
            expectSuccessResult(result);
            expect(complaint.status).toBe(ProcedureComplaintStatus.Filled);
            expect(complaint.complainantType).toBe(input.complainantType);
            expect(complaint.complainantName).toBe(input.complainantName);
            expect(complaint.isParticipant).toBe(input.isParticipant);
            expect(complaint.complaintRegNumber).toBe(input.complaintRegNumber);
            expect(complaint.complaintSubmitDate).toBe(
                input.complaintSubmitDate,
            );
            expect(complaint.complaintReceiptDate).toBe(
                input.complaintReceiptDate,
            );
            expect(complaint.reviewBody).toBe(input.reviewBody);
            expect(complaint.complaintSubject).toEqual(input.complaintSubject);
            expect(complaint.complaintDocumentId).toBe(complaintDocumentId);
            expect(
                complaint.additionalDocuments.map(
                    (document) => document.documentId,
                ),
            ).toEqual([additionalDocumentId]);
            expect(complaint.additionalDocuments[0]?.procedureComplaintId).toBe(
                complaintId,
            );
        });

        it("accepts every one of the twelve subjects at once", () => {
            // Arrange
            const complaint = buildComplaint();
            const complaintSubject = Object.values(ComplaintSubject);

            // Act
            const result = complaint.fill(buildFillInput({ complaintSubject }));

            // Assert
            expectSuccessResult(result);
            expect(complaint.complaintSubject).toEqual(complaintSubject);
        });

        it("accepts a legal entity with a representative", () => {
            // Arrange
            const complaint = buildComplaint();
            const complainantRepresentative = "Мария Иванова";

            // Act
            const result = complaint.fill(
                buildFillInput({
                    complainantType: ComplainantType.LegalEntity,
                    complainantName: "Строй ЕООД",
                    complainantRepresentative,
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(complaint.complainantRepresentative).toBe(
                complainantRepresentative,
            );
        });

        it("accepts the ВАС as the reviewing body", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.fill(
                buildFillInput({ reviewBody: ComplaintReviewBody.Sac }),
            );

            // Assert
            expectSuccessResult(result);
            expect(complaint.reviewBody).toBe(ComplaintReviewBody.Sac);
        });

        it("accepts false as an answer to the participation question", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.fill(
                buildFillInput({ isParticipant: false }),
            );

            // Assert
            expectSuccessResult(result);
            expect(complaint.isParticipant).toBe(false);
        });

        it("accepts a submission date and a receipt date on today's Bulgarian calendar day", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.fill(
                buildFillInput({
                    complaintSubmitDate: TODAY,
                    complaintReceiptDate: TODAY,
                }),
            );

            // Assert
            expectSuccessResult(result);
        });

        it("clears the representative when the complainant is a natural person", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.fill(
                buildFillInput({
                    complainantType: ComplainantType.NaturalPerson,
                    complainantRepresentative: "Мария Иванова",
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(complaint.complainantRepresentative).toBeNull();
        });

        it("keeps a filled complaint filled when its data is corrected", () => {
            // Arrange
            const complaint = buildComplaint({
                status: ProcedureComplaintStatus.Filled,
            });
            const complaintRegNumber = "ВХ-777/2026";

            // Act
            const result = complaint.fill(
                buildFillInput({ complaintRegNumber }),
            );

            // Assert
            expectSuccessResult(result);
            expect(complaint.status).toBe(ProcedureComplaintStatus.Filled);
            expect(complaint.complaintRegNumber).toBe(complaintRegNumber);
        });

        it("keeps a published complaint with decisions published and correctable", () => {
            // Arrange
            const complaint = buildPublishedComplaint({
                decisions: [buildDecisionProps()],
            });
            const complaintRegNumber = "ВХ-888/2026";

            // Act
            const result = complaint.fill(
                buildFillInput({ complaintRegNumber }),
            );

            // Assert
            expectSuccessResult(result);
            expect(complaint.status).toBe(ProcedureComplaintStatus.Published);
            expect(complaint.complaintRegNumber).toBe(complaintRegNumber);
            expect(complaint.decisions).toHaveLength(1);
        });

        it("keeps the rows of accompanying documents that stay, adds the new ones and drops the rest", () => {
            // Arrange
            const keptRow = buildAdditionalDocumentProps(additionalDocumentId);
            const droppedRow = buildAdditionalDocumentProps(
                secondAdditionalDocumentId,
            );
            const complaint = buildComplaint({
                status: ProcedureComplaintStatus.Filled,
                additionalDocuments: [keptRow, droppedRow],
            });

            // Act
            const result = complaint.fill(
                buildFillInput({
                    additionalDocumentIds: [
                        thirdAdditionalDocumentId,
                        additionalDocumentId,
                    ],
                }),
            );

            // Assert
            expectSuccessResult(result);
            const rows = complaint.additionalDocuments;
            expect(rows.map((document) => document.documentId)).toEqual([
                additionalDocumentId,
                thirdAdditionalDocumentId,
            ]);
            expect(rows[0]?.id).toBe(keptRow.id);
            expect(rows[1]?.id).not.toBe(droppedRow.id);
        });
    });

    describe("failure", () => {
        it("reports every empty required field at once and leaves the complaint in draft", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.fill({
                complainantType: null,
                complainantName: null,
                complainantRepresentative: null,
                isParticipant: null,
                complaintRegNumber: null,
                complaintSubmitDate: null,
                complaintReceiptDate: null,
                reviewBody: null,
                complaintSubject: [],
                complaintDocumentId: null,
                additionalDocumentIds: [],
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [
                    ["complainantType"],
                    ["complainantName"],
                    ["isParticipant"],
                    ["complaintRegNumber"],
                    ["complaintSubmitDate"],
                    ["complaintReceiptDate"],
                    ["reviewBody"],
                    ["complaintSubject"],
                    ["complaintDocumentId"],
                ],
            });
            expect(complaint.status).toBe(ProcedureComplaintStatus.Draft);
        });

        it("reports a submission date that is not a valid date", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.fill(
                buildFillInput({ complaintSubmitDate: new Date(Number.NaN) }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["complaintSubmitDate"]],
            });
        });

        it("rejects a complainant name shorter than three characters", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.fill(
                buildFillInput({ complainantName: "Ив" }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["complainantName"]],
            });
        });

        it("rejects a complainant name longer than the column allows", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.fill(
                buildFillInput({
                    complainantName: "а".repeat(StringType.Text500 + 1),
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["complainantName"]],
            });
        });

        it("rejects a legal entity without a representative", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.fill(
                buildFillInput({
                    complainantType: ComplainantType.LegalEntity,
                    complainantRepresentative: null,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["complainantRepresentative"]],
            });
        });

        it("rejects a submission date in the future", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.fill(
                buildFillInput({
                    complaintSubmitDate: TOMORROW,
                    complaintReceiptDate: TOMORROW,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["complaintSubmitDate"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.complaintSubmitDateMustNotBeInFuture,
            );
        });

        it("rejects a receipt date in the future", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.fill(
                buildFillInput({ complaintReceiptDate: TOMORROW }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["complaintReceiptDate"]],
            });
        });

        it("rejects a receipt date before the submission date", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.fill(
                buildFillInput({
                    complaintSubmitDate: TODAY,
                    complaintReceiptDate: YESTERDAY,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["complaintReceiptDate"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.complaintReceiptDateBeforeSubmitDate,
            );
        });

        it.each(["ADMINISTRATIVE_COURT", "OTHER"])(
            "rejects the removed reviewing body %s",
            (reviewBody) => {
                // Arrange
                const complaint = buildComplaint();

                // Act
                const result = complaint.fill(
                    buildFillInput({
                        reviewBody: reviewBody as ComplaintReviewBody,
                    }),
                );

                // Assert
                expectFailureResult(result, {
                    kind: failureKind.validation,
                    issuePaths: [["reviewBody"]],
                });
                expect(result.error.messageKeyword).toBe(
                    validation.keywords.invalid,
                );
            },
        );

        it("rejects an empty complaint subject", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.fill(
                buildFillInput({ complaintSubject: [] }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["complaintSubject"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.complaintSubjectRequired,
            );
        });

        it("rejects a duplicated complaint subject", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.fill(
                buildFillInput({
                    complaintSubject: [
                        ComplaintSubject.Action,
                        ComplaintSubject.Action,
                    ],
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["complaintSubject"]],
            });
        });

        it("rejects a missing complaint document", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.fill(
                buildFillInput({ complaintDocumentId: null }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["complaintDocumentId"]],
            });
        });

        it("rejects an accompanying document id that is not a uuid", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.fill(
                buildFillInput({ additionalDocumentIds: ["not-a-uuid"] }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["additionalDocumentIds", 0]],
            });
        });

        it("rejects an accompanying document listed twice", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.fill(
                buildFillInput({
                    additionalDocumentIds: [
                        additionalDocumentId,
                        additionalDocumentId,
                    ],
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["additionalDocumentIds", 1]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.complaintAdditionalDocumentDuplicate,
            );
        });

        it("rejects the complaint PDF listed among the accompanying documents", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.fill(
                buildFillInput({
                    additionalDocumentIds: [complaintDocumentId],
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["additionalDocumentIds", 0]],
            });
        });

        it("rejects more accompanying documents than the cap allows", () => {
            // Arrange
            const complaint = buildComplaint();
            const additionalDocumentIds = Array.from(
                { length: complaintAdditionalDocumentsMaxCount + 1 },
                (_, index) => uuidAt(index + 1),
            );

            // Act
            const result = complaint.fill(
                buildFillInput({ additionalDocumentIds }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["additionalDocumentIds"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.complaintAdditionalDocumentsLimit,
            );
        });

        it("rejects a decision's document reused as the complaint PDF", () => {
            // Arrange
            const complaint = buildPublishedComplaint({
                decisions: [buildDecisionProps()],
            });

            // Act
            const result = complaint.fill(
                buildFillInput({ complaintDocumentId: decisionDocumentId }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["complaintDocumentId"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.complaintDocumentAlreadyAttached,
            );
            expect(complaint.complaintDocumentId).toBe(complaintDocumentId);
        });

        it("rejects a ruling's document reused as an accompanying document", () => {
            // Arrange
            const complaint = buildPublishedComplaint({
                decisions: [buildDecisionProps(), buildRulingProps()],
            });

            // Act
            const result = complaint.fill(
                buildFillInput({ additionalDocumentIds: [rulingDocumentId] }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["additionalDocumentIds", 0]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.complaintDocumentAlreadyAttached,
            );
        });
    });
});

describe("ProcedureComplaint.publish", () => {
    describe("success", () => {
        it("moves a filled complaint to published", () => {
            // Arrange
            const complaint = buildComplaint({
                status: ProcedureComplaintStatus.Filled,
            });

            // Act
            const result = complaint.publish();

            // Assert
            expectSuccessResult(result);
            expect(complaint.status).toBe(ProcedureComplaintStatus.Published);
            expect(complaint.isPublished).toBe(true);
        });
    });

    describe("failure", () => {
        it.each([
            ProcedureComplaintStatus.Draft,
            ProcedureComplaintStatus.Published,
        ])("rejects a %s complaint and leaves its status", (status) => {
            // Arrange
            const complaint = buildComplaint({ status });

            // Act
            const result = complaint.publish();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.complaintPublishRequiresFilled,
            );
            expect(complaint.status).toBe(status);
        });
    });
});

describe("ProcedureComplaint.ensureDeletable", () => {
    describe("success", () => {
        it("allows deleting a draft complaint", () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = complaint.ensureDeletable();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it.each([
            ProcedureComplaintStatus.Filled,
            ProcedureComplaintStatus.Published,
        ])("rejects deleting a %s complaint", (status) => {
            // Arrange
            const complaint = buildComplaint({ status });

            // Act
            const result = complaint.ensureDeletable();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.complaintDeleteRequiresDraft,
            );
        });
    });
});

describe("ProcedureComplaint.addDecision", () => {
    describe("success", () => {
        it.each(Object.values(ProcedureComplaintDecisionType))(
            "appends a %s to a published complaint after the ones it already holds",
            (type) => {
                // Arrange
                const complaint = buildPublishedComplaint({
                    decisions: [buildDecisionProps()],
                });
                const input = buildDecisionInput({ type });

                // Act
                const result = complaint.addDecision(input);

                // Assert
                expectSuccessResult(result);
                const { decision } = result.value;
                expect(complaint.decisions.map(({ id }) => id)).toEqual([
                    decisionId,
                    decision.id,
                ]);
                expect(decision.procedureComplaintId).toBe(complaintId);
                expect(decision.type).toBe(type);
                expect(decision.reviewBody).toBe(input.reviewBody);
                expect(decision.decisionNumber).toBe(input.decisionNumber);
                expect(decision.decisionDate).toEqual(input.decisionDate);
                expect(decision.documentId).toBe(input.documentId);
            },
        );

        it("accepts a decision dated the day the complaint was received", () => {
            // Arrange
            const complaint = buildPublishedComplaint();

            // Act
            const result = complaint.addDecision(
                buildDecisionInput({ decisionDate: TWO_DAYS_AGO }),
            );

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it.each([
            ProcedureComplaintStatus.Draft,
            ProcedureComplaintStatus.Filled,
        ])("rejects a %s complaint and records nothing", (status) => {
            // Arrange
            const complaint = buildComplaint({ status });

            // Act
            const result = complaint.addDecision(buildDecisionInput());

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.complaintDecisionRequiresPublished,
            );
            expect(complaint.decisions).toEqual([]);
        });

        it("reports every missing field at once", () => {
            // Arrange
            const complaint = buildPublishedComplaint();

            // Act
            const result = complaint.addDecision({
                type: null,
                reviewBody: null,
                decisionNumber: null,
                decisionDate: null,
                documentId: null,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [
                    ["type"],
                    ["reviewBody"],
                    ["decisionNumber"],
                    ["decisionDate"],
                    ["documentId"],
                ],
            });
            expect(complaint.decisions).toEqual([]);
        });

        it("rejects a type other than a decision or a ruling", () => {
            // Arrange
            const complaint = buildPublishedComplaint();

            // Act
            const result = complaint.addDecision(
                buildDecisionInput({
                    type: "UPHELD" as ProcedureComplaintDecisionType,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["type"]],
            });
        });

        it("rejects a decision number longer than the column allows", () => {
            // Arrange
            const complaint = buildPublishedComplaint();

            // Act
            const result = complaint.addDecision(
                buildDecisionInput({
                    decisionNumber: "1".repeat(StringType.Text25 + 1),
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["decisionNumber"]],
            });
        });

        it("rejects a decision dated in the future", () => {
            // Arrange
            const complaint = buildPublishedComplaint();

            // Act
            const result = complaint.addDecision(
                buildDecisionInput({ decisionDate: TOMORROW }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["decisionDate"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .complaintDecisionDateMustNotBeInFuture,
            );
        });

        it("rejects a decision dated before the complaint was received", () => {
            // Arrange
            const complaint = buildPublishedComplaint({
                complaintReceiptDate: YESTERDAY,
            });

            // Act
            const result = complaint.addDecision(
                buildDecisionInput({ decisionDate: TWO_DAYS_AGO }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["decisionDate"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .complaintDecisionDateBeforeReceiptDate,
            );
        });

        it("rejects a reviewing body outside the КЗК and the ВАС", () => {
            // Arrange
            const complaint = buildPublishedComplaint();

            // Act
            const result = complaint.addDecision(
                buildDecisionInput({
                    reviewBody: "OTHER" as ComplaintReviewBody,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["reviewBody"]],
            });
        });

        it("rejects a decision document that is not a uuid", () => {
            // Arrange
            const complaint = buildPublishedComplaint();

            // Act
            const result = complaint.addDecision(
                buildDecisionInput({ documentId: "not-a-uuid" }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["documentId"]],
            });
        });

        it.each([
            ["the complaint PDF", complaintDocumentId],
            ["an accompanying document", additionalDocumentId],
            ["another decision's document", decisionDocumentId],
            ["a ruling's document", rulingDocumentId],
        ])("rejects %s as the decision document", (_, documentId) => {
            // Arrange
            const complaint = buildPublishedComplaint({
                additionalDocuments: [
                    buildAdditionalDocumentProps(additionalDocumentId),
                ],
                decisions: [buildDecisionProps(), buildRulingProps()],
            });

            // Act
            const result = complaint.addDecision(
                buildDecisionInput({ documentId }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["documentId"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.complaintDocumentAlreadyAttached,
            );
            expect(complaint.decisions).toHaveLength(2);
        });
    });
});

describe("ProcedureComplaint constructor", () => {
    describe("success", () => {
        it("starts with no accompanying documents and no decisions when the stored row carries none", () => {
            // Arrange
            const props = buildComplaintProps();
            const { additionalDocuments, decisions, ...withoutChildren } =
                props;

            // Act
            const complaint = new ProcedureComplaint(withoutChildren);

            // Assert
            expect(complaint.additionalDocuments).toEqual([]);
            expect(complaint.decisions).toEqual([]);
            expect(additionalDocuments).toEqual([]);
            expect(decisions).toEqual([]);
        });
    });
});
