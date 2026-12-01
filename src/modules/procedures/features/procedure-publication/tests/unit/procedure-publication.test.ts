import { afterEach, describe, expect, it, vi } from "vitest";

import { ConcessionNoticeRegime } from "@/building-blocks/domain/concession-notice-regime";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import {
    BgPublicationFormKey,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared/domain";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    ProcedurePublication,
    resolveOpeningNoticeRegime,
} from "../../domain/procedure-publication";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { ProcedurePublicationStatus } from "../../domain/procedure-publication-status";

const procedureId = "11111111-1111-7111-8111-111111111111";
const publicationFormId = "22222222-2222-7222-8222-222222222222";
const correctsPublicationId = "33333333-3333-7333-8333-333333333333";

const stateGazetteIssueNumber = "бр. 62 от 2026 г.";
const stateGazetteIssueDate = new Date("2026-07-28T00:00:00.000Z");
const deferredAt = new Date("2026-10-16T09:30:00.000Z");

const standardRegimeAboveThreshold = {
    isRepeat: false,
    isAboveEuropeanThreshold: true,
    regimes: [ConcessionNoticeRegime.Standard],
} as const;
const belowThreshold = {
    isRepeat: false,
    isAboveEuropeanThreshold: false,
    regimes: [],
} as const;

function buildProcedurePublication(): ProcedurePublication {
    const result = ProcedurePublication.create({
        procedureId,
        publicationFormId,
        formKey: TedPublicationFormKey.ConcessionNotice,
        ...standardRegimeAboveThreshold,
    });
    expectSuccessResult(result);

    return result.value;
}

// The below-threshold opening notice as it stands when the officer is asked for
// the Държавен вестник issue: submitted, its publication awaiting nothing but
// that report.
function buildSubmittedOpeningNotice(
    kind: ProcedurePublicationKind = ProcedurePublicationKind.ConcessionNotice,
): ProcedurePublication {
    const result =
        kind === ProcedurePublicationKind.Corrigendum
            ? ProcedurePublication.create({
                  procedureId,
                  publicationFormId,
                  formKey: BgPublicationFormKey.ProcedureOpeningNotice,
                  kind,
                  correctsPublicationId,
              })
            : ProcedurePublication.create({
                  procedureId,
                  publicationFormId,
                  formKey: BgPublicationFormKey.ProcedureOpeningNotice,
                  ...belowThreshold,
              });
    expectSuccessResult(result);
    result.value.syncStatus(ProcedurePublicationStatus.Submitted);

    return result.value;
}

describe("ProcedurePublication.create", () => {
    describe("success", () => {
        it("starts a concession notice link in draft status without a corrected publication", () => {
            // Act
            const result = ProcedurePublication.create({
                procedureId,
                publicationFormId,
                formKey: TedPublicationFormKey.ConcessionNotice,
                ...standardRegimeAboveThreshold,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.status).toBe(ProcedurePublicationStatus.Draft);
            expect(result.value.kind).toBe(
                ProcedurePublicationKind.ConcessionNotice,
            );
            expect(result.value.isCorrigendum).toBe(false);
            expect(result.value.correctsPublicationId).toBeNull();
        });

        it("accepts the light-regime form a mixed subject above the threshold may choose", () => {
            // Arrange
            const formKey = TedPublicationFormKey.PriorInformationNotice;

            // Act
            const result = ProcedurePublication.create({
                procedureId,
                publicationFormId,
                formKey,
                isRepeat: false,
                isAboveEuropeanThreshold: true,
                regimes: [
                    ConcessionNoticeRegime.Light,
                    ConcessionNoticeRegime.Standard,
                ],
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.formKey).toBe(formKey);
        });

        it("accepts the repeat notice for a repeat procedure above the threshold", () => {
            // Arrange
            const formKey = BgPublicationFormKey.RepeatProcedureNotice;

            // Act
            const result = ProcedurePublication.create({
                procedureId,
                publicationFormId,
                formKey,
                ...standardRegimeAboveThreshold,
                isRepeat: true,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.formKey).toBe(formKey);
            expect(result.value.kind).toBe(
                ProcedurePublicationKind.ConcessionNotice,
            );
        });

        it("creates a corrigendum of the repeat notice on the same form key", () => {
            // Act
            const result = ProcedurePublication.create({
                procedureId,
                publicationFormId,
                formKey: BgPublicationFormKey.RepeatProcedureNotice,
                kind: ProcedurePublicationKind.Corrigendum,
                correctsPublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.isCorrigendum).toBe(true);
        });

        it("creates a corrigendum that references the publication it amends", () => {
            // Act
            const result = ProcedurePublication.create({
                procedureId,
                publicationFormId,
                formKey: TedPublicationFormKey.ConcessionNotice,
                kind: ProcedurePublicationKind.Corrigendum,
                correctsPublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.kind).toBe(
                ProcedurePublicationKind.Corrigendum,
            );
            expect(result.value.isCorrigendum).toBe(true);
            expect(result.value.correctsPublicationId).toBe(
                correctsPublicationId,
            );
        });

        it("creates a corrigendum that follows the legacy notice of a migrated procedure", () => {
            // Act
            const result = ProcedurePublication.create({
                procedureId,
                publicationFormId,
                formKey: TedPublicationFormKey.ConcessionNotice,
                kind: ProcedurePublicationKind.Corrigendum,
                followsLegacyNotice: true,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.isCorrigendum).toBe(true);
            expect(result.value.correctsPublicationId).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects a corrigendum that follows the legacy notice yet references a publication", () => {
            // Act
            const result = ProcedurePublication.create({
                procedureId,
                publicationFormId,
                formKey: TedPublicationFormKey.ConcessionNotice,
                kind: ProcedurePublicationKind.Corrigendum,
                correctsPublicationId,
                followsLegacyNotice: true,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
        });

        it("rejects a concession notice that follows a legacy notice", () => {
            // Act
            const result = ProcedurePublication.create({
                procedureId,
                publicationFormId,
                formKey: TedPublicationFormKey.ConcessionNotice,
                kind: ProcedurePublicationKind.ConcessionNotice,
                followsLegacyNotice: true,
                ...standardRegimeAboveThreshold,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
        });

        it("rejects a form key the regimes the subject admits do not route to", () => {
            // Act
            const result = ProcedurePublication.create({
                procedureId,
                publicationFormId,
                formKey: TedPublicationFormKey.ConcessionNotice,
                isRepeat: false,
                isAboveEuropeanThreshold: true,
                regimes: [ConcessionNoticeRegime.Light],
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["formKey"]],
            });
        });

        it("rejects the Official Journal concession notice for a repeat procedure above the threshold", () => {
            // Act
            const result = ProcedurePublication.create({
                procedureId,
                publicationFormId,
                formKey: TedPublicationFormKey.ConcessionNotice,
                ...standardRegimeAboveThreshold,
                isRepeat: true,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["formKey"]],
            });
        });

        it("rejects the repeat notice for a procedure that repeats none", () => {
            // Act
            const result = ProcedurePublication.create({
                procedureId,
                publicationFormId,
                formKey: BgPublicationFormKey.RepeatProcedureNotice,
                ...belowThreshold,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["formKey"]],
            });
        });

        it("rejects an Official Journal form key below the threshold", () => {
            // Act
            const result = ProcedurePublication.create({
                procedureId,
                publicationFormId,
                formKey: TedPublicationFormKey.PriorInformationNotice,
                ...belowThreshold,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["formKey"]],
            });
        });

        it("rejects a corrigendum on a form key this module does not announce on", () => {
            // Act
            const result = ProcedurePublication.create({
                procedureId,
                publicationFormId,
                formKey: TedPublicationFormKey.ConcessionAwardNotice,
                kind: ProcedurePublicationKind.Corrigendum,
                correctsPublicationId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["formKey"]],
            });
        });

        it("rejects a corrigendum that does not reference a publication to amend", () => {
            // Act
            const result = ProcedurePublication.create({
                procedureId,
                publicationFormId,
                formKey: TedPublicationFormKey.ConcessionNotice,
                kind: ProcedurePublicationKind.Corrigendum,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
        });

        it("rejects a concession notice that references a publication to amend", () => {
            // Act
            const result = ProcedurePublication.create({
                procedureId,
                publicationFormId,
                formKey: TedPublicationFormKey.ConcessionNotice,
                kind: ProcedurePublicationKind.ConcessionNotice,
                correctsPublicationId,
                ...standardRegimeAboveThreshold,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
        });
    });
});

describe("ProcedurePublication.syncStatus", () => {
    describe("success", () => {
        it("mirrors the linked publication form status", () => {
            // Arrange
            const procedurePublication = buildProcedurePublication();

            // Act
            procedurePublication.syncStatus(
                ProcedurePublicationStatus.Submitting,
            );

            // Assert
            expect(procedurePublication.status).toBe(
                ProcedurePublicationStatus.Submitting,
            );
            expect(procedurePublication.publishedAt).toBeNull();
        });

        it("stamps the publication date reported with the published status", () => {
            // Arrange
            const procedurePublication = buildProcedurePublication();
            const publishedAt = new Date("2026-07-01T09:00:00.000Z");

            // Act
            procedurePublication.syncStatus(
                ProcedurePublicationStatus.Published,
                publishedAt,
            );

            // Assert
            expect(procedurePublication.status).toBe(
                ProcedurePublicationStatus.Published,
            );
            expect(procedurePublication.publishedAt).toEqual(publishedAt);
        });

        it("keeps the first publication date when the published status is redelivered", () => {
            // Arrange
            const procedurePublication = buildProcedurePublication();
            const publishedAt = new Date("2026-07-01T09:00:00.000Z");
            procedurePublication.syncStatus(
                ProcedurePublicationStatus.Published,
                publishedAt,
            );

            // Act
            procedurePublication.syncStatus(
                ProcedurePublicationStatus.Published,
                new Date("2026-07-09T09:00:00.000Z"),
            );

            // Assert
            expect(procedurePublication.publishedAt).toEqual(publishedAt);
        });

        it("falls back to the sync time when the published status reports no date", () => {
            // Arrange
            const procedurePublication = buildProcedurePublication();
            const beforeSync = new Date();

            // Act
            procedurePublication.syncStatus(
                ProcedurePublicationStatus.Published,
            );

            // Assert
            expect(
                procedurePublication.publishedAt?.getTime(),
            ).toBeGreaterThanOrEqual(beforeSync.getTime());
        });
    });
});

describe("ProcedurePublication.recordStateGazetteIssue", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    describe("success", () => {
        it("records the issue the officer reported, trimmed", () => {
            // Arrange
            const procedurePublication = buildSubmittedOpeningNotice();

            // Act
            const result = procedurePublication.recordStateGazetteIssue({
                stateGazetteIssueNumber: `  ${stateGazetteIssueNumber}  `,
                stateGazetteIssueDate,
            });

            // Assert
            expectSuccessResult(result);
            expect(procedurePublication.stateGazetteIssueNumber).toBe(
                stateGazetteIssueNumber,
            );
            expect(procedurePublication.stateGazetteIssueDate).toEqual(
                stateGazetteIssueDate,
            );
        });

        // A correction of the national opening notice is announced in the
        // Gazette exactly as the notice was, so it carries the issue that
        // published it. Whether this instance is such a correction is the
        // caller's gate: the form family it turns on is not the entity's to
        // know.
        it("records the issue on a corrigendum", () => {
            // Arrange
            const procedurePublication = buildSubmittedOpeningNotice(
                ProcedurePublicationKind.Corrigendum,
            );

            // Act
            const result = procedurePublication.recordStateGazetteIssue({
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectSuccessResult(result);
            expect(procedurePublication.stateGazetteIssueNumber).toBe(
                stateGazetteIssueNumber,
            );
            expect(procedurePublication.stateGazetteIssueDate).toEqual(
                stateGazetteIssueDate,
            );
        });

        it("records today's issue confirmed just after midnight in Sofia", () => {
            // Arrange
            vi.useFakeTimers();
            vi.setSystemTime(new Date("2026-10-04T21:30:00.000Z"));
            const procedurePublication = buildSubmittedOpeningNotice();
            const todayInSofia = new Date("2026-10-05T00:00:00.000Z");

            // Act
            const result = procedurePublication.recordStateGazetteIssue({
                stateGazetteIssueNumber,
                stateGazetteIssueDate: todayInSofia,
            });

            // Assert
            expectSuccessResult(result);
            expect(procedurePublication.stateGazetteIssueDate).toEqual(
                todayInSofia,
            );
        });
    });

    describe("failure", () => {
        it("rejects a notice that has not been submitted", () => {
            // Arrange
            const procedurePublication = buildProcedurePublication();

            // Act
            const result = procedurePublication.recordStateGazetteIssue({
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(procedurePublication.stateGazetteIssueNumber).toBeNull();
            expect(procedurePublication.stateGazetteIssueDate).toBeNull();
        });

        it("rejects a blank issue number", () => {
            // Arrange
            const procedurePublication = buildSubmittedOpeningNotice();

            // Act
            const result = procedurePublication.recordStateGazetteIssue({
                stateGazetteIssueNumber: "   ",
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["stateGazetteIssueNumber"]],
            });
            expect(procedurePublication.stateGazetteIssueDate).toBeNull();
        });

        it("rejects a missing issue date", () => {
            // Arrange
            const procedurePublication = buildSubmittedOpeningNotice();

            // Act
            const result = procedurePublication.recordStateGazetteIssue({
                stateGazetteIssueNumber,
                stateGazetteIssueDate: null,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["stateGazetteIssueDate"]],
            });
            expect(procedurePublication.stateGazetteIssueNumber).toBeNull();
        });

        it("rejects an issue number longer than the form allows", () => {
            // Arrange
            const procedurePublication = buildSubmittedOpeningNotice();
            const overlongIssueNumber = "б".repeat(21);

            // Act
            const result = procedurePublication.recordStateGazetteIssue({
                stateGazetteIssueNumber: overlongIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["stateGazetteIssueNumber"]],
            });
            expect(procedurePublication.stateGazetteIssueNumber).toBeNull();
        });

        it("refuses a notice already published without its issue", () => {
            // Arrange
            const procedurePublication = buildSubmittedOpeningNotice();
            expectSuccessResult(
                procedurePublication.deferStateGazetteIssue(deferredAt),
            );

            // Act
            const result = procedurePublication.recordStateGazetteIssue({
                stateGazetteIssueNumber: "бр. 62 от 2026 г.",
                stateGazetteIssueDate: new Date("2026-07-28T00:00:00.000Z"),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.publicationNotAwaitingConfirmation,
            );
            expect(procedurePublication.stateGazetteIssueNumber).toBeNull();
        });
        // The issue may long predate the confirmation — the notice is sent to the
        // Gazette out of band — so the date is bounded on one side only.
        it("rejects an issue dated in the future", () => {
            // Arrange
            const procedurePublication = buildSubmittedOpeningNotice();
            const futureIssueDate = new Date(Date.now() + 24 * 60 * 60 * 1000);

            // Act
            const result = procedurePublication.recordStateGazetteIssue({
                stateGazetteIssueNumber,
                stateGazetteIssueDate: futureIssueDate,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["stateGazetteIssueDate"]],
            });
            expect(procedurePublication.stateGazetteIssueDate).toBeNull();
        });
    });
});

describe("ProcedurePublication.deferStateGazetteIssue", () => {
    describe("success", () => {
        it("stamps the deferral on a submitted notice", () => {
            // Arrange
            const procedurePublication = buildSubmittedOpeningNotice();

            // Act
            const result =
                procedurePublication.deferStateGazetteIssue(deferredAt);

            // Assert
            expectSuccessResult(result);
            expect(procedurePublication.stateGazetteIssueDeferredAt).toEqual(
                deferredAt,
            );
            expect(procedurePublication.stateGazetteIssueNumber).toBeNull();
            expect(procedurePublication.stateGazetteIssueDate).toBeNull();
        });
    });

    describe("failure", () => {
        it.each([
            ProcedurePublicationStatus.Draft,
            ProcedurePublicationStatus.ReadyToSubmit,
            ProcedurePublicationStatus.Submitting,
            ProcedurePublicationStatus.Published,
            ProcedurePublicationStatus.PublicationFailed,
        ])("refuses a notice whose status is %p", (status) => {
            // Arrange
            const procedurePublication = buildSubmittedOpeningNotice();
            procedurePublication.syncStatus(status);

            // Act
            const result =
                procedurePublication.deferStateGazetteIssue(deferredAt);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.publicationNotAwaitingConfirmation,
            );
            expect(procedurePublication.stateGazetteIssueDeferredAt).toBeNull();
        });

        it("refuses a notice already published without its issue", () => {
            // Arrange
            const procedurePublication = buildSubmittedOpeningNotice();
            expectSuccessResult(
                procedurePublication.deferStateGazetteIssue(deferredAt),
            );

            // Act
            const result = procedurePublication.deferStateGazetteIssue(
                new Date("2026-10-17T09:30:00.000Z"),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.publicationNotAwaitingConfirmation,
            );
            expect(procedurePublication.stateGazetteIssueDeferredAt).toEqual(
                deferredAt,
            );
        });

        it("refuses a notice whose issue is already recorded", () => {
            // Arrange
            const procedurePublication = buildSubmittedOpeningNotice();
            expectSuccessResult(
                procedurePublication.recordStateGazetteIssue({
                    stateGazetteIssueNumber: "бр. 62 от 2026 г.",
                    stateGazetteIssueDate: new Date("2026-07-28T00:00:00.000Z"),
                }),
            );

            // Act
            const result =
                procedurePublication.deferStateGazetteIssue(deferredAt);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.publicationNotAwaitingConfirmation,
            );
            expect(procedurePublication.stateGazetteIssueDeferredAt).toBeNull();
        });
    });
});

describe("ProcedurePublication.recordDeferredStateGazetteIssue", () => {
    const stateGazetteIssueNumber = "бр. 84 от 2026 г.";
    const stateGazetteIssueDate = new Date("2026-10-14T00:00:00.000Z");

    function buildDeferred(): ProcedurePublication {
        const procedurePublication = buildSubmittedOpeningNotice();
        expectSuccessResult(
            procedurePublication.deferStateGazetteIssue(deferredAt),
        );
        procedurePublication.syncStatus(ProcedurePublicationStatus.Published);

        return procedurePublication;
    }

    describe("success", () => {
        it("records the issue of a notice published without one", () => {
            // Arrange
            const procedurePublication = buildDeferred();

            // Act
            const result = procedurePublication.recordDeferredStateGazetteIssue(
                {
                    stateGazetteIssueNumber: `  ${stateGazetteIssueNumber}  `,
                    stateGazetteIssueDate,
                },
            );

            // Assert
            expectSuccessResult(result);
            expect(procedurePublication.stateGazetteIssueNumber).toBe(
                stateGazetteIssueNumber,
            );
            expect(procedurePublication.stateGazetteIssueDate).toEqual(
                stateGazetteIssueDate,
            );
        });
    });

    describe("failure", () => {
        it("refuses a notice that was not published without its issue", () => {
            // Arrange
            const procedurePublication = buildSubmittedOpeningNotice();

            // Act
            const result = procedurePublication.recordDeferredStateGazetteIssue(
                {
                    stateGazetteIssueNumber,
                    stateGazetteIssueDate,
                },
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.stateGazetteIssueNotPending,
            );
            expect(procedurePublication.stateGazetteIssueNumber).toBeNull();
        });

        it("refuses a second recording of the issue", () => {
            // Arrange
            const procedurePublication = buildDeferred();
            expectSuccessResult(
                procedurePublication.recordDeferredStateGazetteIssue({
                    stateGazetteIssueNumber,
                    stateGazetteIssueDate,
                }),
            );

            // Act
            const result = procedurePublication.recordDeferredStateGazetteIssue(
                {
                    stateGazetteIssueNumber: "бр. 85 от 2026 г.",
                    stateGazetteIssueDate,
                },
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.stateGazetteIssueNotPending,
            );
            expect(procedurePublication.stateGazetteIssueNumber).toBe(
                stateGazetteIssueNumber,
            );
        });

        it("rejects a missing issue date", () => {
            // Arrange
            const procedurePublication = buildDeferred();

            // Act
            const result = procedurePublication.recordDeferredStateGazetteIssue(
                {
                    stateGazetteIssueNumber,
                    stateGazetteIssueDate: null,
                },
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["stateGazetteIssueDate"]],
            });
            expect(procedurePublication.stateGazetteIssueNumber).toBeNull();
        });
    });
});

describe("ProcedurePublication.stampPublishedIdentity", () => {
    describe("success", () => {
        it("stamps the provider's own publication number when one is given", () => {
            // Arrange
            const procedurePublication = buildProcedurePublication();
            const noticeIdentifier = "0099887766-2026";
            const publicationNumber = "2026/S 123-456789";

            // Act — a mint sequence offered alongside a real one must be ignored.
            procedurePublication.stampPublishedIdentity(
                noticeIdentifier,
                publicationNumber,
                7,
            );

            // Assert
            expect(procedurePublication.noticeIdentifier).toBe(
                noticeIdentifier,
            );
            expect(procedurePublication.publicationNumber).toBe(
                publicationNumber,
            );
        });

        it("mints a placeholder shaped F-XXXXXX when the provider gives none and none is stamped yet", () => {
            // Arrange
            const procedurePublication = buildSubmittedOpeningNotice();

            // Act
            procedurePublication.stampPublishedIdentity(null, null, 123);

            // Assert
            expect(procedurePublication.publicationNumber).toBe("F-000123");
        });

        it("mints for a corrigendum of the national opening notice", () => {
            // Arrange
            const procedurePublication = buildSubmittedOpeningNotice(
                ProcedurePublicationKind.Corrigendum,
            );

            // Act
            procedurePublication.stampPublishedIdentity(null, null, 42);

            // Assert
            expect(procedurePublication.publicationNumber).toBe("F-000042");
        });

        it("does not mint a second time once a value is already stamped", () => {
            // Arrange
            const procedurePublication = buildSubmittedOpeningNotice();
            procedurePublication.stampPublishedIdentity(null, null, 1);

            // Act — a redelivery that finds the provider still silent must not
            // burn a second sequence value or move the number already stamped.
            procedurePublication.stampPublishedIdentity(null, null, 999);

            // Assert
            expect(procedurePublication.publicationNumber).toBe("F-000001");
        });

        it("does not mint when no sequence is offered", () => {
            // Arrange
            const procedurePublication = buildProcedurePublication();

            // Act
            procedurePublication.stampPublishedIdentity(null, null);

            // Assert
            expect(procedurePublication.publicationNumber).toBeNull();
        });
    });
});

describe("ProcedurePublication.ensureReadyToSubmit", () => {
    describe("success", () => {
        it("passes when the mirrored form status is ready to submit", () => {
            // Arrange
            const procedurePublication = buildProcedurePublication();
            procedurePublication.syncStatus(
                ProcedurePublicationStatus.ReadyToSubmit,
            );

            // Act
            const result = procedurePublication.ensureReadyToSubmit();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects a form that was never certified by the publisher", () => {
            // Arrange
            const procedurePublication = buildProcedurePublication();

            // Act
            const result = procedurePublication.ensureReadyToSubmit();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("ProcedurePublication.resolveConcessionPublicationFormKeys", () => {
    describe("success", () => {
        it("routes a light-regime procedure above the threshold to the eForms subtype-14 form alone", () => {
            // Act
            const formKeys =
                ProcedurePublication.resolveConcessionPublicationFormKeys(
                    {
                        isRepeat: false,
                        isAboveEuropeanThreshold: true,
                    },
                    [ConcessionNoticeRegime.Light],
                );

            // Assert
            expect(formKeys).toEqual([
                TedPublicationFormKey.PriorInformationNotice,
            ]);
        });

        it("offers both Official Journal forms, light regime first, to a mixed subject above the threshold", () => {
            // Act
            const formKeys =
                ProcedurePublication.resolveConcessionPublicationFormKeys(
                    {
                        isRepeat: false,
                        isAboveEuropeanThreshold: true,
                    },
                    [
                        ConcessionNoticeRegime.Light,
                        ConcessionNoticeRegime.Standard,
                    ],
                );

            // Assert
            expect(formKeys).toEqual([
                TedPublicationFormKey.PriorInformationNotice,
                TedPublicationFormKey.ConcessionNotice,
            ]);
        });

        it("routes a standard-regime procedure above the threshold to the eForms subtype-19 form alone", () => {
            // Act
            const formKeys =
                ProcedurePublication.resolveConcessionPublicationFormKeys(
                    {
                        isRepeat: false,
                        isAboveEuropeanThreshold: true,
                    },
                    [ConcessionNoticeRegime.Standard],
                );

            // Assert
            expect(formKeys).toEqual([TedPublicationFormKey.ConcessionNotice]);
        });

        it.each([
            [[ConcessionNoticeRegime.Light]],
            [[ConcessionNoticeRegime.Light, ConcessionNoticeRegime.Standard]],
            [[ConcessionNoticeRegime.Standard]],
            [[]],
        ])(
            "routes a below-threshold procedure to the Bulgarian national form whatever the regimes %p",
            (regimes: readonly ConcessionNoticeRegime[]) => {
                // Act
                const formKeys =
                    ProcedurePublication.resolveConcessionPublicationFormKeys(
                        { isRepeat: false, isAboveEuropeanThreshold: false },
                        regimes,
                    );

                // Assert
                expect(formKeys).toEqual([
                    BgPublicationFormKey.ProcedureOpeningNotice,
                ]);
            },
        );

        it.each([
            [true, [ConcessionNoticeRegime.Standard]],
            [true, [ConcessionNoticeRegime.Light]],
            [false, []],
        ])(
            "routes a repeat procedure to the repeat notice alone, above the threshold %p with regimes %p",
            (isAboveEuropeanThreshold: boolean, regimes: readonly ConcessionNoticeRegime[]) => {
                // Act
                const formKeys =
                    ProcedurePublication.resolveConcessionPublicationFormKeys(
                        { isRepeat: true, isAboveEuropeanThreshold },
                        regimes,
                    );

                // Assert
                expect(formKeys).toEqual([
                    BgPublicationFormKey.RepeatProcedureNotice,
                ]);
            },
        );

        it("routes an above-threshold procedure whose subject admits no regime to no form", () => {
            // Act
            const formKeys =
                ProcedurePublication.resolveConcessionPublicationFormKeys(
                    {
                        isRepeat: false,
                        isAboveEuropeanThreshold: true,
                    },
                    [],
                );

            // Assert
            expect(formKeys).toEqual([]);
        });
    });
});

describe("resolveOpeningNoticeRegime", () => {
    describe("success", () => {
        it("reads the light regime off the eForms subtype-14 form key", () => {
            // Act
            const regime = resolveOpeningNoticeRegime(
                TedPublicationFormKey.PriorInformationNotice,
            );

            // Assert
            expect(regime).toBe(ConcessionNoticeRegime.Light);
        });

        it("reads the standard regime off the eForms subtype-19 form key", () => {
            // Act
            const regime = resolveOpeningNoticeRegime(
                TedPublicationFormKey.ConcessionNotice,
            );

            // Assert
            expect(regime).toBe(ConcessionNoticeRegime.Standard);
        });

        it("returns null for the Bulgarian national form, which has no regime", () => {
            // Act
            const regime = resolveOpeningNoticeRegime(
                BgPublicationFormKey.ProcedureOpeningNotice,
            );

            // Assert
            expect(regime).toBeNull();
        });
    });
});

describe("ProcedurePublication.hasCorrigendumNotice", () => {
    describe("success", () => {
        it.each([
            [
                BgPublicationFormKey.ProcedureOpeningNotice,
                ProcedurePublicationKind.Corrigendum,
                true,
            ],
            [
                BgPublicationFormKey.ProcedureOpeningNotice,
                ProcedurePublicationKind.ConcessionNotice,
                false,
            ],
            [
                BgPublicationFormKey.RepeatProcedureNotice,
                ProcedurePublicationKind.Corrigendum,
                false,
            ],
            [
                TedPublicationFormKey.ConcessionNotice,
                ProcedurePublicationKind.Corrigendum,
                false,
            ],
        ])("returns for %s of kind %s: %s", (formKey, kind, expected) => {
            // Act
            const hasCorrigendumNotice =
                ProcedurePublication.hasCorrigendumNotice(formKey, kind);

            // Assert
            expect(hasCorrigendumNotice).toBe(expected);
        });
    });
});

describe("ProcedurePublication.attachCorrigendumNoticeDocument", () => {
    const documentId = "44444444-4444-7444-8444-444444444444";

    function buildPublishedBgCorrigendum(): ProcedurePublication {
        const publication = buildSubmittedOpeningNotice(
            ProcedurePublicationKind.Corrigendum,
        );
        publication.syncStatus(ProcedurePublicationStatus.Published);

        return publication;
    }

    describe("success", () => {
        it("attaches the document to a published below-threshold corrigendum", () => {
            // Arrange
            const publication = buildPublishedBgCorrigendum();

            // Act
            const result =
                publication.attachCorrigendumNoticeDocument(documentId);

            // Assert
            expectSuccessResult(result);
            expect(publication.corrigendumNoticeDocumentId).toBe(documentId);
        });
    });

    describe("failure", () => {
        it("refuses to replace a document already attached", () => {
            // Arrange
            const publication = buildPublishedBgCorrigendum();
            publication.attachCorrigendumNoticeDocument(documentId);

            // Act
            const result = publication.attachCorrigendumNoticeDocument(
                "55555555-5555-7555-8555-555555555555",
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(publication.corrigendumNoticeDocumentId).toBe(documentId);
        });

        it("refuses a corrigendum that is not published yet", () => {
            // Arrange
            const publication = buildSubmittedOpeningNotice(
                ProcedurePublicationKind.Corrigendum,
            );

            // Act
            const result =
                publication.attachCorrigendumNoticeDocument(documentId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .corrigendumNoticeDocumentNotAttachable,
            );
        });

        it("refuses a concession notice", () => {
            // Arrange
            const publication = buildSubmittedOpeningNotice();
            publication.syncStatus(ProcedurePublicationStatus.Published);

            // Act
            const result =
                publication.attachCorrigendumNoticeDocument(documentId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("ProcedurePublication.linkAmendmentDecision", () => {
    const amendmentDecisionId = "66666666-6666-7666-8666-666666666666";

    describe("success", () => {
        it("links the decision to a corrigendum, and accepts the same link again", () => {
            // Arrange
            const publication = buildSubmittedOpeningNotice(
                ProcedurePublicationKind.Corrigendum,
            );

            // Act
            const first =
                publication.linkAmendmentDecision(amendmentDecisionId);
            const again =
                publication.linkAmendmentDecision(amendmentDecisionId);

            // Assert
            expectSuccessResult(first);
            expectSuccessResult(again);
            expect(publication.amendmentDecisionId).toBe(amendmentDecisionId);
        });
    });

    describe("failure", () => {
        it("refuses to relink a corrigendum to another decision", () => {
            // Arrange
            const publication = buildSubmittedOpeningNotice(
                ProcedurePublicationKind.Corrigendum,
            );
            publication.linkAmendmentDecision(amendmentDecisionId);

            // Act
            const result = publication.linkAmendmentDecision(
                "77777777-7777-7777-8777-777777777777",
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(publication.amendmentDecisionId).toBe(amendmentDecisionId);
        });

        it("refuses a concession notice", () => {
            // Arrange
            const publication = buildSubmittedOpeningNotice();

            // Act
            const result =
                publication.linkAmendmentDecision(amendmentDecisionId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});
