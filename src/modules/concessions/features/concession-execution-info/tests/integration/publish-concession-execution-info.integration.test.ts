import { beforeEach, describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    type PublicationFormAnswers,
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
    PublicationFormSubmittedEvent,
} from "@/building-blocks/publication-forms-shared";
import { expectSuccessResult } from "@/tests/default-assertions";
import { capturedDomainEvents } from "@/tests/integration/context";
import { enqueuePublicationFormDocumentMock } from "@/tests/integration/module-test-doubles";
import { withExclusiveSequenceCounters } from "@/tests/integration/sequence-counter-lock";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { buildMinimalExecutionInfoAnswers } from "../../../../tests/integration/concession-execution-info-answers-factory";
import {
    createConcessionOfficer,
    createSpecialLawConcession,
    forceOpenConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { ConcessionStatus } from "../../../concession/domain/concession-status";

const { createConcessionExecutionInfoAction } = await import(
    "../../application/create-concession-execution-info/create-concession-execution-info.action"
);
const { saveConcessionExecutionInfoDraftAction } = await import(
    "../../application/save-concession-execution-info-draft/save-concession-execution-info-draft.action"
);
const { validateConcessionExecutionInfoDraftAction } = await import(
    "../../application/validate-concession-execution-info-draft/validate-concession-execution-info-draft.action"
);
const { publishConcessionExecutionInfoAction } = await import(
    "../../application/publish-concession-execution-info/publish-concession-execution-info.action"
);
const { PublicationFormSubmittedProcessExecutionInfoSubmission } = await import(
    "../../application/domain-event-handlers/publication-form-submitted-process-execution-info-submission"
);
const { PublicationFormStatusChangedSyncConcessionExecutionInfo } =
    await import(
        "../../application/domain-event-handlers/publication-form-status-changed-sync-concession-execution-info"
    );
const { PublicationFormPublishedStoreExecutionInfoDocument } = await import(
    "../../application/domain-event-handlers/publication-form-published-store-execution-info-document"
);

const concessionPublicationSequenceName = "concession-publication";
const reportingYear = new Date().getFullYear() - 1;

async function createOpenConcession(): Promise<string> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Publish Report Municipality"),
        concedentName: uniqueName("Publish Report Concedent"),
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        law: ConcessionLaw.Zuchk,
        concessionName: uniqueName("Концесия за публикуване на отчет"),
    });
    await forceOpenConcession({ concessionId });

    return concessionId;
}

async function createReport(
    concessionId: string,
): Promise<{ executionInfoId: string; publicationFormId: string }> {
    const created = await createConcessionExecutionInfoAction({
        concessionId,
        reportingYear,
    });
    expectSuccessResult(created);

    const form = await prisma.publicationForm.findUniqueOrThrow({
        where: { id: created.value.publicationFormId },
        select: { answers: true },
    });
    const saved = await saveConcessionExecutionInfoDraftAction({
        executionInfoId: created.value.executionInfoId,
        answers: buildMinimalExecutionInfoAnswers(
            form.answers as unknown as PublicationFormAnswers,
        ),
    });
    expectSuccessResult(saved);

    return {
        executionInfoId: created.value.executionInfoId,
        publicationFormId: created.value.publicationFormId,
    };
}

// Drives the report through the worker pass the publish schedules: the
// submitted event handled by this feature's own handler, which the bg
// provider completes as published on the spot.
async function processScheduledSubmission(
    publicationFormId: string,
): Promise<void> {
    const submittedEvent = capturedDomainEvents.find(
        (event) =>
            event.type === PublicationFormSubmittedEvent.type &&
            event.payload.publicationFormId === publicationFormId,
    );

    if (!submittedEvent) {
        throw new Error("Expected a publication-form-submitted event.");
    }

    await PublicationFormSubmittedProcessExecutionInfoSubmission.handle(
        PublicationFormSubmittedEvent.create({
            publicationFormId,
            submissionId: String(submittedEvent.payload.submissionId),
        }),
    );
}

function capturedPublishedEvent(
    publicationFormId: string,
): PublicationFormStatusChangedEvent {
    const event = capturedDomainEvents.find(
        (candidate) =>
            candidate.type === PublicationFormStatusChangedEvent.type &&
            candidate.payload.publicationFormId === publicationFormId &&
            candidate.payload.status === PublicationFormStatus.Published,
    );

    if (!event) {
        throw new Error("Expected a published status-changed event.");
    }

    return event as unknown as PublicationFormStatusChangedEvent;
}

async function validateAndPublish(executionInfoId: string): Promise<void> {
    const validation = await validateConcessionExecutionInfoDraftAction({
        executionInfoId,
    });
    expectSuccessResult(validation);
    expect(validation.value.passed).toBe(true);

    const published = await publishConcessionExecutionInfoAction({
        executionInfoId,
    });
    expectSuccessResult(published);
    expect(published.value.outcome).toBe("submitted");
}

describe("publishConcessionExecutionInfoAction", () => {
    beforeEach(() => {
        enqueuePublicationFormDocumentMock.mockReset();
    });

    describe("success", () => {
        it("marks the form ready on validation and publishes it in the scheduled worker pass", async () => {
            // Arrange
            const concessionId = await createOpenConcession();
            const { executionInfoId, publicationFormId } =
                await createReport(concessionId);

            // Act
            await validateAndPublish(executionInfoId);
            await processScheduledSubmission(publicationFormId);

            // Assert
            const form = await prisma.publicationForm.findUniqueOrThrow({
                where: { id: publicationFormId },
            });
            expect(form.status).toBe(PublicationFormStatus.Published);
            const submission =
                await prisma.publicationFormSubmission.findFirstOrThrow({
                    where: { publicationFormId },
                    orderBy: { attempt: "desc" },
                });
            expect(submission.status).toBe("published");
            expect(submission.publishedAt).not.toBeNull();
        });

        it("mirrors the hand-over onto the report row before the worker pass", async () => {
            // Arrange
            const concessionId = await createOpenConcession();
            const { executionInfoId } = await createReport(concessionId);

            // Act
            await validateAndPublish(executionInfoId);

            // Assert
            const row = await prisma.concessionExecutionInfo.findUniqueOrThrow({
                where: { id: executionInfoId },
            });
            expect(row.status).toBe(PublicationFormStatus.Submitting);
            expect(row.publishedAt).toBeNull();
        });

        it("mirrors the published status and its date onto the report row", async () => {
            // Arrange
            const concessionId = await createOpenConcession();
            const { executionInfoId, publicationFormId } =
                await createReport(concessionId);
            await validateAndPublish(executionInfoId);
            await processScheduledSubmission(publicationFormId);
            const publishedEvent = capturedPublishedEvent(publicationFormId);

            // Act
            await PublicationFormStatusChangedSyncConcessionExecutionInfo.handle(
                publishedEvent,
            );

            // Assert
            const row = await prisma.concessionExecutionInfo.findUniqueOrThrow({
                where: { id: executionInfoId },
            });
            expect(row.status).toBe(PublicationFormStatus.Published);
            expect(row.publishedAt).not.toBeNull();
        });

        it("leaves the concession, its publications and the publication-number sequence untouched", async () => {
            // Arrange
            const concessionId = await createOpenConcession();
            const { executionInfoId, publicationFormId } =
                await createReport(concessionId);
            const before = await prisma.concession.findUniqueOrThrow({
                where: { id: concessionId },
                select: { status: true, publicationNumber: true },
            });
            const publicationsBefore = await prisma.concessionPublication.count(
                { where: { concessionId } },
            );
            await withExclusiveSequenceCounters(async () => {
                const sequenceBefore =
                    await prisma.publicationNumberSequence.findUnique({
                        where: { name: concessionPublicationSequenceName },
                    });

                // Act
                await validateAndPublish(executionInfoId);
                await processScheduledSubmission(publicationFormId);
                await PublicationFormStatusChangedSyncConcessionExecutionInfo.handle(
                    capturedPublishedEvent(publicationFormId),
                );

                // Assert
                const after = await prisma.concession.findUniqueOrThrow({
                    where: { id: concessionId },
                    select: { status: true, publicationNumber: true },
                });
                expect(after.status).toBe(ConcessionStatus.Open);
                expect(after.publicationNumber).toBe(before.publicationNumber);
                expect(
                    await prisma.concessionPublication.count({
                        where: { concessionId },
                    }),
                ).toBe(publicationsBefore);
                const sequenceAfter =
                    await prisma.publicationNumberSequence.findUnique({
                        where: { name: concessionPublicationSequenceName },
                    });
                expect(sequenceAfter?.value ?? null).toBe(
                    sequenceBefore?.value ?? null,
                );
            });
        });

        it("schedules the report document titled by its year and concession name once published", async () => {
            // Arrange
            const concessionId = await createOpenConcession();
            const { executionInfoId, publicationFormId } =
                await createReport(concessionId);
            await validateAndPublish(executionInfoId);
            await processScheduledSubmission(publicationFormId);

            // Act
            await PublicationFormPublishedStoreExecutionInfoDocument.handle(
                capturedPublishedEvent(publicationFormId),
            );

            // Assert
            const { concessionName } =
                await prisma.concession.findUniqueOrThrow({
                    where: { id: concessionId },
                    select: { concessionName: true },
                });
            expect(enqueuePublicationFormDocumentMock).toHaveBeenCalledWith({
                publicationFormId,
                titleKeyword: str.concessions.executionInfo.documentTitle,
                titleValues: { year: String(reportingYear), concessionName },
                fileNameKeyword: str.concessions.executionInfo.formTitle,
                fileNameValues: { year: String(reportingYear) },
            });
        });

        it("publishes a second report for the same year as a separate form", async () => {
            // Arrange
            const concessionId = await createOpenConcession();
            const first = await createReport(concessionId);
            await validateAndPublish(first.executionInfoId);
            await processScheduledSubmission(first.publicationFormId);
            const second = await createReport(concessionId);

            // Act
            await validateAndPublish(second.executionInfoId);
            await processScheduledSubmission(second.publicationFormId);

            // Assert
            const forms = await prisma.publicationForm.findMany({
                where: {
                    id: {
                        in: [first.publicationFormId, second.publicationFormId],
                    },
                },
                select: { status: true },
            });
            expect(forms.map((form) => form.status)).toEqual([
                PublicationFormStatus.Published,
                PublicationFormStatus.Published,
            ]);
        });
    });
});
