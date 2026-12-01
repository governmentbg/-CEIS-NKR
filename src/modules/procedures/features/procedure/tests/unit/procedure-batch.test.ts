import { describe, expect, it } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import {
    type OpenProcedureBatchInput,
    ProcedureBatch,
    type ProcedureBatchProps,
} from "../../domain/procedure-batch";
import { ProcedureBatchStatus } from "../../domain/procedure-batch-status";
import { ProcedureStatus } from "../../domain/procedure-status";

// 09:00 UTC is the same calendar day in Sofia (UTC+3 in July).
const PUBLICATION_DATE = new Date("2025-07-11T09:00:00.000Z");
const CLOSED_ON = new Date("2026-09-16T10:00:00.000Z");
const REMINDER_SENT_AT = new Date("2026-10-12T00:00:30.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;
const THREE_WEEKS_MS = 21 * DAY_MS;
const FOUR_WEEKS_MS = 28 * DAY_MS;

const concedentOrganizationId = "11111111-1111-7111-8111-111111111111";
const closingDocumentId = "22222222-2222-7222-8222-222222222222";

function buildOpenInput(
    overrides: Partial<OpenProcedureBatchInput> = {},
): OpenProcedureBatchInput {
    return {
        concedentOrganizationId,
        concedentType: "state",
        isJointProcedure: false,
        concessionSubjectType: ConcessionSubjectType.Services,
        isAboveEuropeanThreshold: false,
        sequence: 371,
        publishedAt: PUBLICATION_DATE,
        ...overrides,
    };
}

function buildBatch(
    overrides: Partial<ProcedureBatchProps> = {},
): ProcedureBatch {
    return new ProcedureBatch({
        id: "019ee082-1de6-7000-a92b-01af505a2bb6",
        publicationNumber: "1127-371/11.07.2025",
        concedentOrganizationId,
        status: ProcedureBatchStatus.Open,
        closingDocumentId: null,
        closedOn: null,
        closingReminderSentAt: null,
        ...overrides,
    });
}

describe("ProcedureBatch.open", () => {
    describe("success", () => {
        it.each([
            {
                concedentType: "state",
                subject: ConcessionSubjectType.Construction,
                aboveThreshold: false,
                prefix: "1117",
            },
            {
                concedentType: "state",
                subject: ConcessionSubjectType.Services,
                aboveThreshold: false,
                prefix: "1127",
            },
            {
                concedentType: "municipal",
                subject: ConcessionSubjectType.Construction,
                aboveThreshold: true,
                prefix: "1218",
            },
            {
                concedentType: "municipal",
                subject: ConcessionSubjectType.Services,
                aboveThreshold: true,
                prefix: "1228",
            },
        ])(
            "opens a file and mints the $prefix Lot ID for $concedentType / $subject / above=$aboveThreshold",
            ({ concedentType, subject, aboveThreshold, prefix }) => {
                // Arrange
                const input = buildOpenInput({
                    concedentType,
                    concessionSubjectType: subject,
                    isAboveEuropeanThreshold: aboveThreshold,
                });

                // Act
                const result = ProcedureBatch.open(input);

                // Assert
                expectSuccessResult(result);
                const { procedureBatch } = result.value;
                expect(procedureBatch.publicationNumber).toBe(
                    `${prefix}-${input.sequence}/11.07.2025`,
                );
                expect(procedureBatch.concedentOrganizationId).toBe(
                    concedentOrganizationId,
                );
                expect(procedureBatch.status).toBe(ProcedureBatchStatus.Open);
                expect(procedureBatch.isOpen).toBe(true);
                expect(procedureBatch.closingDocumentId).toBeNull();
                expect(procedureBatch.closedOn).toBeNull();
                expect(procedureBatch.closingReminderSentAt).toBeNull();
            },
        );

        // A joint concession is classified by the agreement, so grantor digit 3
        // replaces whichever digit the conducting concedent's own type would give.
        it.each([{ concedentType: "state" }, { concedentType: "municipal" }])(
            "stamps grantor digit 3 for a joint procedure whose primary is $concedentType",
            ({ concedentType }) => {
                // Arrange
                const input = buildOpenInput({
                    concedentType,
                    isJointProcedure: true,
                });

                // Act
                const result = ProcedureBatch.open(input);

                // Assert
                expectSuccessResult(result);
                expect(result.value.procedureBatch.publicationNumber).toBe(
                    "1327-371/11.07.2025",
                );
            },
        );

        it("formats the publication date in the Europe/Sofia time zone", () => {
            // Arrange — 22:30 UTC is already the next day in Sofia.
            const input = buildOpenInput({
                sequence: 5,
                publishedAt: new Date("2025-07-11T22:30:00.000Z"),
            });

            // Act
            const result = ProcedureBatch.open(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.procedureBatch.publicationNumber).toBe(
                "1127-5/12.07.2025",
            );
        });
    });

    describe("failure", () => {
        it("rejects opening when the concession subject type is not set", () => {
            // Arrange
            const input = buildOpenInput({ concessionSubjectType: null });

            // Act
            const result = ProcedureBatch.open(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .publicationNumberSubjectTypeUnsupported,
            );
        });

        it("rejects opening for a grantor type outside the mapped set", () => {
            // Arrange
            const input = buildOpenInput({ concedentType: "unknown" });

            // Act
            const result = ProcedureBatch.open(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .publicationNumberGrantorTypeUnsupported,
            );
        });
    });
});

describe("ProcedureBatch.attachClosingDocument", () => {
    describe("success", () => {
        it("attaches a document to an open file", () => {
            // Arrange
            const batch = buildBatch();

            // Act
            const result = batch.attachClosingDocument(closingDocumentId);

            // Assert
            expectSuccessResult(result);
            expect(batch.closingDocumentId).toBe(closingDocumentId);
            expect(batch.status).toBe(ProcedureBatchStatus.Open);
        });

        it("replaces the document an open file already holds", () => {
            // Arrange
            const replacementDocumentId =
                "33333333-3333-7333-8333-333333333333";
            const batch = buildBatch({ closingDocumentId });

            // Act
            const result = batch.attachClosingDocument(replacementDocumentId);

            // Assert
            expectSuccessResult(result);
            expect(batch.closingDocumentId).toBe(replacementDocumentId);
        });
    });

    describe("failure", () => {
        it("rejects a closed file", () => {
            // Arrange
            const batch = buildBatch({
                status: ProcedureBatchStatus.Closed,
                closingDocumentId,
                closedOn: CLOSED_ON,
            });
            const replacementDocumentId =
                "33333333-3333-7333-8333-333333333333";

            // Act
            const result = batch.attachClosingDocument(replacementDocumentId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.batchNotOpen,
            );
            expect(batch.closingDocumentId).toBe(closingDocumentId);
        });
    });
});

describe("ProcedureBatch.close", () => {
    describe("success", () => {
        it("closes an open file whose procedures have all ended and stamps the date", () => {
            // Arrange
            const batch = buildBatch({ closingDocumentId });

            // Act
            const result = batch.close({
                closedOn: CLOSED_ON,
                procedureStatuses: [
                    ProcedureStatus.Terminated,
                    ProcedureStatus.Completed,
                ],
            });

            // Assert
            expectSuccessResult(result);
            expect(batch.status).toBe(ProcedureBatchStatus.Closed);
            expect(batch.isOpen).toBe(false);
            expect(batch.closedOn).toEqual(CLOSED_ON);
            expect(batch.closingDocumentId).toBe(closingDocumentId);
        });
    });

    describe("failure", () => {
        it.each([
            ProcedureStatus.Draft,
            ProcedureStatus.PendingPublication,
            ProcedureStatus.Open,
            ProcedureStatus.Suspended,
        ])("rejects a file with a procedure in %s", (status) => {
            // Arrange
            const batch = buildBatch({ closingDocumentId });

            // Act
            const result = batch.close({
                closedOn: CLOSED_ON,
                procedureStatuses: [ProcedureStatus.Terminated, status],
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.batchNotClosable,
            );
            expect(batch.status).toBe(ProcedureBatchStatus.Open);
            expect(batch.closedOn).toBeNull();
        });

        it("rejects a file without a closing document", () => {
            // Arrange
            const batch = buildBatch();

            // Act
            const result = batch.close({
                closedOn: CLOSED_ON,
                procedureStatuses: [ProcedureStatus.Completed],
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.batchClosingDocumentRequired,
            );
            expect(batch.status).toBe(ProcedureBatchStatus.Open);
            expect(batch.closedOn).toBeNull();
        });

        it("rejects a file that is already closed", () => {
            // Arrange
            const batch = buildBatch({
                status: ProcedureBatchStatus.Closed,
                closingDocumentId,
                closedOn: CLOSED_ON,
            });

            // Act
            const result = batch.close({
                closedOn: new Date("2026-09-17T10:00:00.000Z"),
                procedureStatuses: [ProcedureStatus.Completed],
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.batchNotOpen,
            );
            expect(batch.closedOn).toEqual(CLOSED_ON);
        });

        it("rejects a file migrated closed without a closing date or document", () => {
            // Arrange
            const batch = buildBatch({ status: ProcedureBatchStatus.Closed });

            // Act
            const closeResult = batch.close({
                closedOn: CLOSED_ON,
                procedureStatuses: [ProcedureStatus.Completed],
            });
            const attachResult = batch.attachClosingDocument(closingDocumentId);

            // Assert
            expectFailureResult(closeResult, { kind: failureKind.state });
            expectFailureResult(attachResult, { kind: failureKind.state });
            expect(batch.isOpen).toBe(false);
            expect(batch.closedOn).toBeNull();
            expect(batch.closingDocumentId).toBeNull();
        });
    });
});

describe("ProcedureBatch.recordClosingReminderSent", () => {
    describe("success", () => {
        it("stamps an open file with ended procedures that was never reminded", () => {
            // Arrange
            const batch = buildBatch();

            // Act
            const result = batch.recordClosingReminderSent({
                sentAt: REMINDER_SENT_AT,
                procedureStatuses: [
                    ProcedureStatus.Terminated,
                    ProcedureStatus.Completed,
                ],
            });

            // Assert
            expectSuccessResult(result);
            expect(batch.closingReminderSentAt).toEqual(REMINDER_SENT_AT);
            expect(batch.status).toBe(ProcedureBatchStatus.Open);
        });

        it("stamps a file reminded four weeks earlier on a tick that fires a minute sooner", () => {
            // Arrange
            const previousReminderSentAt = new Date(
                REMINDER_SENT_AT.getTime() - FOUR_WEEKS_MS + 60_000,
            );
            const batch = buildBatch({
                closingReminderSentAt: previousReminderSentAt,
            });

            // Act
            const result = batch.recordClosingReminderSent({
                sentAt: REMINDER_SENT_AT,
                procedureStatuses: [ProcedureStatus.Completed],
            });

            // Assert
            expectSuccessResult(result);
            expect(batch.closingReminderSentAt).toEqual(REMINDER_SENT_AT);
        });
    });

    describe("failure", () => {
        it("rejects a file reminded three weeks earlier", () => {
            // Arrange
            const previousReminderSentAt = new Date(
                REMINDER_SENT_AT.getTime() - THREE_WEEKS_MS,
            );
            const batch = buildBatch({
                closingReminderSentAt: previousReminderSentAt,
            });

            // Act
            const result = batch.recordClosingReminderSent({
                sentAt: REMINDER_SENT_AT,
                procedureStatuses: [ProcedureStatus.Completed],
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.batchClosingReminderNotDue,
            );
            expect(batch.closingReminderSentAt).toEqual(previousReminderSentAt);
        });

        it("rejects a file holding a draft repeat", () => {
            // Arrange
            const batch = buildBatch();

            // Act
            const result = batch.recordClosingReminderSent({
                sentAt: REMINDER_SENT_AT,
                procedureStatuses: [
                    ProcedureStatus.Terminated,
                    ProcedureStatus.Draft,
                ],
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.batchNotClosable,
            );
            expect(batch.closingReminderSentAt).toBeNull();
        });

        it("rejects a closed file", () => {
            // Arrange
            const batch = buildBatch({
                status: ProcedureBatchStatus.Closed,
                closingDocumentId,
                closedOn: CLOSED_ON,
            });

            // Act
            const result = batch.recordClosingReminderSent({
                sentAt: REMINDER_SENT_AT,
                procedureStatuses: [ProcedureStatus.Completed],
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.batchNotOpen,
            );
            expect(batch.closingReminderSentAt).toBeNull();
        });
    });
});
