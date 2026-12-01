import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { failureKind } from "@/building-blocks/domain/result";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
    PublicationFormSubmittedEvent,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import {
    answerKey,
    type PublicationFormAnswerValue,
} from "@/building-blocks/publication-forms-shared/domain";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { capturedDomainEvents } from "@/tests/integration/context";
import { completeAnswers } from "@/tests/integration/publication-form-answers";
import { withExclusiveSequenceCounters } from "@/tests/integration/sequence-counter-lock";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import {
    attachRequiredConcessionDocuments,
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createSpecialLawConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { submitConcessionForPublicationAction } from "../../../concession/application/submit-concession-for-publication/submit-concession-for-publication.action";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { concessionRepository } from "../../../concession/infrastructure/concession-repository";
import { createConcessionPublicationAction } from "../../application/create-concession-publication/create-concession-publication.action";
import { PublicationFormFailedReturnConcessionToDraft } from "../../application/domain-event-handlers/publication-form-failed-return-concession-to-draft";
import { PublicationFormPublishedOpenConcession } from "../../application/domain-event-handlers/publication-form-published-open-concession";
import { PublicationFormStatusChangedSyncConcessionPublication } from "../../application/domain-event-handlers/publication-form-status-changed-sync-concession-publication";
import { PublicationFormSubmittedSubmitToTed } from "../../application/domain-event-handlers/publication-form-submitted-submit-to-ted";
import { getConcessionPublicationView } from "../../application/get-concession-publication/get-concession-publication";
import { saveConcessionPublicationDraftAction } from "../../application/save-concession-publication-draft/save-concession-publication-draft.action";
import { validateConcessionPublicationDraftAction } from "../../application/validate-concession-publication-draft/validate-concession-publication-draft.action";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";

const concessionLotSequenceName = "concession";
const zuchkLotIdPattern = /^2257-\d+\/\d{2}\.\d{2}\.\d{4}$/;
const mintedPublicationNumberPattern = /^F-\d{6,}$/;

function answersForFormLevelRules(): Record<
    string,
    PublicationFormAnswerValue
> {
    return {
        [answerKey("awardCriteria.relativeWeight", "0.0")]: "100",
    };
}

interface ZuchkPublication {
    readonly concessionId: string;
    readonly concessionPublicationId: string;
    readonly publicationFormId: string;
}

async function createZuchkPublication({
    label,
    documents = "all",
}: {
    readonly label: string;
    readonly documents?: "all" | "none";
}): Promise<ZuchkPublication> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName(`${label} Municipality`),
        concedentName: uniqueName(`${label} Concedent`),
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        law: ConcessionLaw.Zuchk,
        concessionName: uniqueName(`${label} Концесия за морски плаж`),
    });
    await completeSpecialLawConcessionData({ concessionId });

    if (documents === "all") {
        await attachRequiredConcessionDocuments({
            concessionId,
            law: ConcessionLaw.Zuchk,
        });
    }

    const createResult = await createConcessionPublicationAction({
        concessionId,
    });
    expectSuccessResult(createResult);
    const { concessionPublicationId } = createResult.value;

    const link = await prisma.concessionPublication.findUniqueOrThrow({
        where: { id: concessionPublicationId },
        select: { publicationFormId: true, formKey: true },
    });
    expect(link.formKey).toBe(ConcessionPublicationFormKey.BgZuchkAwardNotice);

    return {
        concessionId,
        concessionPublicationId,
        publicationFormId: link.publicationFormId,
    };
}

async function createValidatedZuchkPublication(options: {
    readonly label: string;
    readonly documents?: "all" | "none";
}): Promise<ZuchkPublication> {
    const publication = await createZuchkPublication(options);
    const view = await getConcessionPublicationView(
        publication.concessionId,
        publication.concessionPublicationId,
    );
    expectSuccessResult(view);
    const model = view.value.publication?.model;

    if (!model) {
        throw new Error("Expected the publication form to be rendered.");
    }

    expectSuccessResult(
        await saveConcessionPublicationDraftAction({
            concessionPublicationId: publication.concessionPublicationId,
            answers: completeAnswers(
                model.schema,
                model.answers,
                answersForFormLevelRules(),
            ),
        }),
    );

    const validationResult = await validateConcessionPublicationDraftAction({
        concessionPublicationId: publication.concessionPublicationId,
    });
    expectSuccessResult(validationResult);
    expect(validationResult.value.passed).toBe(true);

    return publication;
}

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

    await PublicationFormSubmittedSubmitToTed.handle(
        PublicationFormSubmittedEvent.create({
            publicationFormId,
            submissionId: String(submittedEvent.payload.submissionId),
        }),
    );
}

function capturedStatusChangedEvent(
    publicationFormId: string,
    previousStatus: PublicationFormStatus,
    status: PublicationFormStatus,
): PublicationFormStatusChangedEvent {
    const event = capturedDomainEvents.find(
        (candidate) =>
            candidate.type === PublicationFormStatusChangedEvent.type &&
            candidate.payload.publicationFormId === publicationFormId &&
            candidate.payload.previousStatus === previousStatus &&
            candidate.payload.status === status,
    );

    if (!event) {
        throw new Error(
            `Expected a ${previousStatus} to ${status} status-changed event.`,
        );
    }

    return event as unknown as PublicationFormStatusChangedEvent;
}

async function publishZuchkNotice(label: string): Promise<ZuchkPublication> {
    const publication = await createValidatedZuchkPublication({ label });
    const publishResult = await submitConcessionForPublicationAction({
        concessionId: publication.concessionId,
    });
    expectSuccessResult(publishResult);
    expect(publishResult.value.outcome).toBe("submitted");
    await processScheduledSubmission(publication.publicationFormId);

    return publication;
}

describe("submitConcessionForPublicationAction for a ЗУЧК sea-beach concession", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("refuses a concession with no documents attached, as a checklist rather than a failure", async () => {
            // Arrange
            const { concessionId } = await createValidatedZuchkPublication({
                label: "ZuchkNoDocs",
                documents: "none",
            });

            // Act
            const result = await submitConcessionForPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("notReadyToPublish");
            if (result.value.outcome === "notReadyToPublish") {
                const { validation } = result.value;
                expect(validation.isValid).toBe(false);
                expectSuccessResult(validation.concession);
                expectFailureResult(validation.documents, {
                    kind: failureKind.validation,
                });
            }
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
        });

        it("publishes the notice as the scheduled submission is processed, with no external identifier", async () => {
            // Arrange
            const { publicationFormId } = await createValidatedZuchkPublication(
                { label: "ZuchkPublish" },
            );
            expectSuccessResult(
                await submitConcessionForPublicationAction({
                    concessionId: (
                        await prisma.concessionPublication.findFirstOrThrow({
                            where: { publicationFormId },
                            select: { concessionId: true },
                        })
                    ).concessionId,
                }),
            );

            // Act
            await processScheduledSubmission(publicationFormId);

            // Assert
            const form = await prisma.publicationForm.findUnique({
                where: { id: publicationFormId },
            });
            expect(form?.status).toBe(PublicationFormStatus.Published);
            const submission =
                await prisma.publicationFormSubmission.findFirstOrThrow({
                    where: { publicationFormId },
                    orderBy: { attempt: "desc" },
                });
            expect(submission.status).toBe("published");
            expect(submission.publishedAt).not.toBeNull();
            // The registry is this notice's publisher, so the identifier it is
            // registered under is minted at hand-over rather than given back by
            // a counterparty.
            expect(submission.externalId).not.toBeNull();
            expect(submission.submittedAnswers).not.toBeNull();
        });

        it("leaves the published notice out of the publication-check sweep", async () => {
            // Arrange
            const { publicationFormId } =
                await publishZuchkNotice("ZuchkSweep");

            // Act
            const summary =
                await publicationFormService.checkPendingPublications([
                    publicationFormId,
                ]);

            // Assert
            expect(summary.checked).toBe(0);
        });
    });
});

describe("PublicationFormPublishedOpenConcession for a ЗУЧК notice", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("opens the concession and stamps a sea-beach Lot ID from one sequence value", async () => {
            // Arrange
            const { concessionId, publicationFormId } =
                await publishZuchkNotice("ZuchkOpen");
            const publishedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Submitted,
                PublicationFormStatus.Published,
            );
            await withExclusiveSequenceCounters(async () => {
                const sequenceBefore =
                    await prisma.publicationNumberSequence.findUnique({
                        where: { name: concessionLotSequenceName },
                    });

                // Act
                await PublicationFormPublishedOpenConcession.handle(
                    publishedEvent,
                );

                // Assert
                const concession =
                    await concessionRepository.findById(concessionId);
                expect(concession?.status).toBe(ConcessionStatus.Open);
                expect(concession?.publicationNumber).toMatch(
                    zuchkLotIdPattern,
                );
                const sequenceAfter =
                    await prisma.publicationNumberSequence.findUnique({
                        where: { name: concessionLotSequenceName },
                    });
                expect(sequenceAfter?.value).toBe(
                    (sequenceBefore?.value ?? 0) + 1,
                );
            });
        });

        it("allocates no second sequence value when the publication event is redelivered", async () => {
            // Arrange
            const { concessionId, publicationFormId } =
                await publishZuchkNotice("ZuchkRedeliver");
            const publishedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Submitted,
                PublicationFormStatus.Published,
            );
            await PublicationFormPublishedOpenConcession.handle(publishedEvent);
            const afterFirst =
                await concessionRepository.findById(concessionId);
            const linkAfterFirst =
                await prisma.concessionPublication.findFirstOrThrow({
                    where: { publicationFormId },
                });
            await withExclusiveSequenceCounters(async () => {
                const sequenceAfterFirst =
                    await prisma.publicationNumberSequence.findUnique({
                        where: { name: concessionLotSequenceName },
                    });

                // Act
                await PublicationFormPublishedOpenConcession.handle(
                    publishedEvent,
                );

                // Assert
                const afterSecond =
                    await concessionRepository.findById(concessionId);
                expect(afterSecond?.publicationNumber).toBe(
                    afterFirst?.publicationNumber,
                );
                expect(afterSecond?.status).toBe(ConcessionStatus.Open);
                const linkAfterSecond =
                    await prisma.concessionPublication.findFirstOrThrow({
                        where: { publicationFormId },
                    });
                expect(linkAfterSecond.publishedAt).toEqual(
                    linkAfterFirst.publishedAt,
                );
                const sequenceAfterSecond =
                    await prisma.publicationNumberSequence.findUnique({
                        where: { name: concessionLotSequenceName },
                    });
                expect(sequenceAfterSecond?.value).toBe(
                    sequenceAfterFirst?.value,
                );
            });
        });

        // No Bulgarian provider ever returns a publication number
        // (docs/adr/0013-concession-amendment-publication-forms.md, "Every
        // Bulgarian notice mints its own publication number"), so the notice's
        // own link row must mint one itself from the registry-wide counter.
        it("mints a registry-issued publication number on the notice's own link row", async () => {
            // Arrange
            const { publicationFormId } =
                await publishZuchkNotice("ZuchkMintNumber");
            const publishedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Submitted,
                PublicationFormStatus.Published,
            );

            // Act
            await PublicationFormPublishedOpenConcession.handle(publishedEvent);

            // Assert
            const link = await prisma.concessionPublication.findFirstOrThrow({
                where: { publicationFormId },
            });
            expect(link.publicationNumber).toMatch(
                mintedPublicationNumberPattern,
            );
            // Unaffected by this change: the bg provider already mints its own
            // noticeIdentifier at submit (bg-provider.ts, createNoticeIdentifier()).
            expect(link.noticeIdentifier).not.toBeNull();
        });

        // The amendment form page shows this next to the status badge
        // (concession-publication-section-editor.tsx), so the use case behind
        // it has to carry the minted value, not just the repository row.
        it("surfaces the minted publication number through getConcessionPublicationView", async () => {
            // Arrange
            const { concessionId, concessionPublicationId, publicationFormId } =
                await publishZuchkNotice("ZuchkMintView");
            const publishedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Submitted,
                PublicationFormStatus.Published,
            );
            await PublicationFormPublishedOpenConcession.handle(publishedEvent);

            // Act
            const view = await getConcessionPublicationView(
                concessionId,
                concessionPublicationId,
            );

            // Assert
            expectSuccessResult(view);
            expect(view.value.publication?.publicationNumber).toMatch(
                mintedPublicationNumberPattern,
            );
        });

        it("keeps showing the published notice's stored grantor name after the concession's concedent name changes", async () => {
            // Arrange
            const { concessionId, concessionPublicationId } =
                await publishZuchkNotice("ZuchkStoredGrantor");
            const concession =
                await concessionRepository.findById(concessionId);
            const publishedGrantorName = concession?.concedentName;
            await prisma.concession.update({
                where: { id: concessionId },
                data: { concedentName: uniqueName("Кмет след изменение") },
            });

            // Act
            const view = await getConcessionPublicationView(
                concessionId,
                concessionPublicationId,
            );

            // Assert
            expectSuccessResult(view);
            expect(view.value.publication?.status).toBe(
                PublicationFormStatus.Published,
            );
            expect(
                view.value.publication?.model.answers.values[
                    answerKey("grantor.name")
                ],
            ).toBe(publishedGrantorName);
        });

        // The counter itself is registry-wide (docs/adr/0013-…), shared with
        // every other Bulgarian-published notice across the whole suite, so its
        // value is not asserted here — only this row's own number, which is
        // where a second mint would actually show up.
        it("mints no second publication number when the event is redelivered", async () => {
            // Arrange
            const { publicationFormId } =
                await publishZuchkNotice("ZuchkMintRedeliver");
            const publishedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Submitted,
                PublicationFormStatus.Published,
            );
            await PublicationFormPublishedOpenConcession.handle(publishedEvent);
            const linkAfterFirst =
                await prisma.concessionPublication.findFirstOrThrow({
                    where: { publicationFormId },
                });

            // Act
            await PublicationFormPublishedOpenConcession.handle(publishedEvent);

            // Assert
            const linkAfterSecond =
                await prisma.concessionPublication.findFirstOrThrow({
                    where: { publicationFormId },
                });
            expect(linkAfterSecond.publicationNumber).toBe(
                linkAfterFirst.publicationNumber,
            );
        });
    });
});

describe("PublicationFormStatusChangedSyncConcessionPublication for a ЗУЧК notice", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("keeps a published link when the earlier ready-to-submit event is handled late", async () => {
            // Arrange
            const { publicationFormId } =
                await publishZuchkNotice("ZuchkStaleSync");
            await PublicationFormStatusChangedSyncConcessionPublication.handle(
                capturedStatusChangedEvent(
                    publicationFormId,
                    PublicationFormStatus.Submitted,
                    PublicationFormStatus.Published,
                ),
            );
            const staleEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Draft,
                PublicationFormStatus.ReadyToSubmit,
            );

            // Act
            await PublicationFormStatusChangedSyncConcessionPublication.handle(
                staleEvent,
            );

            // Assert
            const link = await prisma.concessionPublication.findFirstOrThrow({
                where: { publicationFormId },
                select: { status: true, publishedAt: true },
            });
            expect(link.status).toBe(PublicationFormStatus.Published);
            expect(link.publishedAt).not.toBeNull();
        });
    });
});

describe("PublicationFormFailedReturnConcessionToDraft for a ЗУЧК notice", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("returns the pending concession to draft when the attempt terminally failed", async () => {
            // Arrange
            const { concessionId, publicationFormId } =
                await createValidatedZuchkPublication({ label: "ZuchkFailed" });
            expectSuccessResult(
                await submitConcessionForPublicationAction({ concessionId }),
            );

            // Act
            await PublicationFormFailedReturnConcessionToDraft.handle(
                PublicationFormStatusChangedEvent.create({
                    publicationFormId,
                    status: PublicationFormStatus.PublicationFailed,
                    previousStatus: PublicationFormStatus.Submitted,
                    publishedAt: null,
                }),
            );

            // Assert
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
        });

        it("keeps the pending concession when the ready-to-submit checkpoint is handled after the publish", async () => {
            // Arrange
            const { concessionId, publicationFormId } =
                await createValidatedZuchkPublication({
                    label: "ZuchkLateCheckpoint",
                });
            expectSuccessResult(
                await submitConcessionForPublicationAction({ concessionId }),
            );
            const promotedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Draft,
                PublicationFormStatus.ReadyToSubmit,
            );

            // Act
            await PublicationFormFailedReturnConcessionToDraft.handle(
                promotedEvent,
            );

            // Assert
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(
                ConcessionStatus.PendingPublication,
            );
        });
    });
});
