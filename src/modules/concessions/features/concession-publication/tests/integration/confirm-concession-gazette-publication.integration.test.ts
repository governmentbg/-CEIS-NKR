import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { failureKind } from "@/building-blocks/domain/result";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
    PublicationFormSubmissionStatus,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { capturedDomainEvents } from "@/tests/integration/context";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { concessionRepository } from "../../../concession/infrastructure/concession-repository";
import { confirmConcessionGazettePublicationAction } from "../../application/confirm-concession-gazette-publication/confirm-concession-gazette-publication.action";
import { PublicationFormFailedReturnConcessionToDraft } from "../../application/domain-event-handlers/publication-form-failed-return-concession-to-draft";
import { withdrawConcessionPublication } from "../../application/withdraw-concession-publication/withdraw-concession-publication";
import { withdrawConcessionPublicationAction } from "../../application/withdraw-concession-publication/withdraw-concession-publication.action";
import { concessionPublicationReadOnlyRepository } from "../../infrastructure/concession-publication-read-only-repository";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";
import {
    createSubmittedZkConcession,
    deliverPublishedEvents,
} from "./zk-gazette-publication-fixture";

const stateGazetteIssueNumber = "бр. 62 от 2026 г.";
const stateGazetteIssueDate = new Date("2026-07-28T00:00:00.000Z");

describe("confirmConcessionGazettePublicationAction", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        // The whole point of the two-step flow: the notice must not publish
        // itself. A regression in the shared auto-publish branch would open
        // the concession here with nobody having confirmed anything.
        it("leaves the notice awaiting the officer after a full publication sweep", async () => {
            // Arrange
            const { concessionId, publicationFormId } =
                await createSubmittedZkConcession();

            // Act
            const summary =
                await publicationFormService.checkPendingPublications([
                    publicationFormId,
                ]);

            // Assert
            expect(summary.published).toBe(0);
            const form = await prisma.publicationForm.findUniqueOrThrow({
                where: { id: publicationFormId },
                select: { status: true },
            });
            expect(form.status).toBe(PublicationFormStatus.Submitted);
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(
                ConcessionStatus.PendingPublication,
            );
            expect(concession?.publicationNumber).toBeNull();
        });

        it("records the issue, publishes the notice and opens the concession", async () => {
            // Arrange
            const { concessionId, concessionPublicationId, publicationFormId } =
                await createSubmittedZkConcession();

            // Act
            const result = await confirmConcessionGazettePublicationAction({
                concessionPublicationId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectSuccessResult(result);
            await deliverPublishedEvents(publicationFormId);

            const link = await prisma.concessionPublication.findUniqueOrThrow({
                where: { id: concessionPublicationId },
                select: {
                    stateGazetteIssueNumber: true,
                    stateGazetteIssueDate: true,
                    publishedAt: true,
                },
            });
            expect(link.stateGazetteIssueNumber).toBe(stateGazetteIssueNumber);
            expect(link.stateGazetteIssueDate).toEqual(stateGazetteIssueDate);

            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Open);
            expect(concession?.publicationNumber).not.toBeNull();

            // The Lot ID is dated by the confirmation, not by the issue the
            // notice appeared in, so a below-threshold lot is dated later
            // than the Gazette issue it announces.
            expect(concession?.publicationNumber).not.toContain("28.07.2026");

            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.confirmConcessionGazettePublication,
                        contextKey: "concessionPublicationId",
                        contextValue: concessionPublicationId,
                    },
                );
            expect(logEntry?.moduleType).toBe(
                applicationLogModuleType.concession,
            );
            expect(logEntry?.context).toEqual({
                concessionId,
                concessionPublicationId,
                stateGazetteIssueNumber,
            });
        });
    });

    describe("failure", () => {
        it("rejects an issue dated in the future", async () => {
            // Arrange
            const { concessionPublicationId } =
                await createSubmittedZkConcession();

            // Act
            const result = await confirmConcessionGazettePublicationAction({
                concessionPublicationId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate: new Date(Date.now() + 86_400_000),
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["stateGazetteIssueDate"]],
            });
        });

        // The stamp and the publication are one transaction, so a refusal after
        // the stamp must take it back with it. The live attempt is driven terminal
        // behind the notice's back — what a concurrently swept or failed
        // submission leaves — so the stamp lands and the publication that follows
        // it cannot. A committed stamp here would be unrecoverable: the panel
        // keys on the issue number being null, so recording one on a notice that
        // never published removes the only control that could retry it, leaving
        // the officer the "waiting for the worker" message forever.
        it("takes the recorded issue back when the publication that follows it fails", async () => {
            // Arrange
            const { concessionPublicationId, publicationFormId } =
                await createSubmittedZkConcession();
            await prisma.publicationFormSubmission.updateMany({
                data: { status: PublicationFormSubmissionStatus.Failed },
                where: {
                    publicationFormId,
                    status: PublicationFormSubmissionStatus.Submitted,
                },
            });

            // Act
            const result = await confirmConcessionGazettePublicationAction({
                concessionPublicationId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result);
            const link = await prisma.concessionPublication.findUniqueOrThrow({
                where: { id: concessionPublicationId },
            });
            expect(link.stateGazetteIssueNumber).toBeNull();
            expect(link.stateGazetteIssueDate).toBeNull();
            expect(link.publishedAt).toBeNull();
            const form = await prisma.publicationForm.findUniqueOrThrow({
                where: { id: publicationFormId },
            });
            expect(form.status).toBe(PublicationFormStatus.Submitted);
            // The audit entry rolls back with the stamp: nothing may claim a
            // confirmation that never published.
            expect(
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.confirmConcessionGazettePublication,
                        contextKey: "concessionPublicationId",
                        contextValue: concessionPublicationId,
                    },
                ),
            ).toBeNull();
        });

        it("rejects a second confirmation of the same notice", async () => {
            // Arrange
            const { concessionPublicationId, publicationFormId } =
                await createSubmittedZkConcession();
            expectSuccessResult(
                await confirmConcessionGazettePublicationAction({
                    concessionPublicationId,
                    stateGazetteIssueNumber,
                    stateGazetteIssueDate,
                }),
            );
            await deliverPublishedEvents(publicationFormId);

            // Act
            const result = await confirmConcessionGazettePublicationAction({
                concessionPublicationId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("withdrawConcessionPublicationAction", { timeout: 240_000 }, () => {
    describe("success", () => {
        it("reopens the notice, returns the concession to draft and records the withdrawal", async () => {
            // Arrange
            const { concessionId, concessionPublicationId, publicationFormId } =
                await createSubmittedZkConcession();

            // Act
            const result = await withdrawConcessionPublicationAction({
                concessionPublicationId,
            });

            // Assert
            expectSuccessResult(result);
            const form = await prisma.publicationForm.findUniqueOrThrow({
                where: { id: publicationFormId },
                select: { status: true },
            });
            expect(form.status).toBe(PublicationFormStatus.ReadyToSubmit);

            const submission =
                await prisma.publicationFormSubmission.findFirstOrThrow({
                    where: { publicationFormId },
                    orderBy: { attempt: "desc" },
                    select: { status: true },
                });
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Withdrawn,
            );

            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);

            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.withdrawConcessionPublication,
                        contextKey: "concessionPublicationId",
                        contextValue: concessionPublicationId,
                    },
                );
            expect(logEntry?.moduleType).toBe(
                applicationLogModuleType.concession,
            );
            expect(logEntry?.context).toEqual({
                concessionId,
                concessionPublicationId,
            });
        });

        // Which step the author is offered must not depend on any status the
        // notice carries: the form's own and the link's mirror are both written
        // by queued handlers, so either would show the wrong step for as long as
        // the worker took. Both are forced to a stale value here to prove the
        // lookup ignores them.
        it("finds the award notice whatever status the notice currently carries", async () => {
            // Arrange
            const { concessionId, concessionPublicationId, publicationFormId } =
                await createSubmittedZkConcession();
            await prisma.concessionPublication.update({
                where: { id: concessionPublicationId },
                data: { status: PublicationFormStatus.ReadyToSubmit },
            });
            await prisma.publicationForm.update({
                where: { id: publicationFormId },
                data: { status: PublicationFormStatus.Submitting },
            });

            // Act
            const link =
                await concessionPublicationReadOnlyRepository.findAwardNoticeByConcessionId(
                    concessionId,
                );

            // Assert
            expect(link?.id).toBe(concessionPublicationId);
            expect(
                publicationFormService.awaitsPublicationConfirmation(
                    link?.formKey ?? "",
                ),
            ).toBe(true);
        });

        // Opening the concession is a queued handler's work, so there is a
        // window where the officer has confirmed and the concession is still
        // PendingPublication. The recorded issue is what closes it: stamped in
        // the same transaction as the publish, it says the officer is done even
        // before the worker runs, so the form is not offered to them twice.
        it("reports the recorded issue before the queued handler opens the concession", async () => {
            // Arrange
            const { concessionId, concessionPublicationId } =
                await createSubmittedZkConcession();
            expectSuccessResult(
                await confirmConcessionGazettePublicationAction({
                    concessionPublicationId,
                    stateGazetteIssueNumber,
                    stateGazetteIssueDate,
                }),
            );

            // Act
            const link =
                await concessionPublicationReadOnlyRepository.findAwardNoticeByConcessionId(
                    concessionId,
                );

            // Assert
            expect(link?.stateGazetteIssueNumber).toBe(stateGazetteIssueNumber);
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(
                ConcessionStatus.PendingPublication,
            );
        });

        // The withdrawal reopens the form on the very transition a stopped
        // notice takes. If the failure handler read it as one, it would race
        // the return the withdraw already performed.
        it("leaves the concession in draft after the failed-attempt handler sees the event", async () => {
            // Arrange
            const { concessionId, concessionPublicationId, publicationFormId } =
                await createSubmittedZkConcession();
            expectSuccessResult(
                await withdrawConcessionPublicationAction({
                    concessionPublicationId,
                }),
            );

            // Act
            const reopenedEvents = capturedDomainEvents.filter(
                (event) =>
                    event.type === PublicationFormStatusChangedEvent.type &&
                    event.payload.publicationFormId === publicationFormId &&
                    event.payload.status ===
                        PublicationFormStatus.ReadyToSubmit &&
                    event.payload.previousStatus ===
                        PublicationFormStatus.Submitted,
            );
            for (const _event of reopenedEvents) {
                await PublicationFormFailedReturnConcessionToDraft.handle(
                    PublicationFormStatusChangedEvent.create({
                        publicationFormId,
                        status: PublicationFormStatus.ReadyToSubmit,
                        previousStatus: PublicationFormStatus.Submitted,
                        publishedAt: null,
                    }),
                );
            }

            // Assert
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
        });
    });

    describe("failure", () => {
        it("rejects a withdrawal once the notice has been confirmed", async () => {
            // Arrange
            const { concessionPublicationId, publicationFormId } =
                await createSubmittedZkConcession();
            expectSuccessResult(
                await confirmConcessionGazettePublicationAction({
                    concessionPublicationId,
                    stateGazetteIssueNumber,
                    stateGazetteIssueDate,
                }),
            );
            await deliverPublishedEvents(publicationFormId);

            // Act
            const result = await withdrawConcessionPublicationAction({
                concessionPublicationId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        // The concession opens between the gate reading it and the write landing —
        // the queued publish handler firing on a notice confirmed concurrently.
        // The use case is called with the entity the gate saw, which is what the
        // action passes it, while the row has already moved to Open; that is the
        // one interleaving a pre-transaction gate cannot catch. Reopening the
        // notice anyway would leave it editable while its concession is already in
        // force, with no way back, so the whole withdrawal has to roll back: the
        // form stays submitted and the attempt keeps no withdrawal record.
        it("leaves the notice submitted when the concession opened before the withdrawal landed", async () => {
            // Arrange
            const { concessionId, concessionPublicationId, publicationFormId } =
                await createSubmittedZkConcession();
            const staleConcession =
                await concessionRepository.findById(concessionId);
            const concessionPublication =
                await concessionPublicationRepository.findById(
                    concessionPublicationId,
                );
            if (!staleConcession || !concessionPublication) {
                throw new Error(
                    "Expected the submitted concession and its notice.",
                );
            }
            await prisma.concession.update({
                data: { status: ConcessionStatus.Open },
                where: { id: concessionId },
            });

            // Act
            const result = await withdrawConcessionPublication({
                concessionPublication,
                concession: staleConcession,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const form = await prisma.publicationForm.findUniqueOrThrow({
                where: { id: publicationFormId },
            });
            expect(form.status).toBe(PublicationFormStatus.Submitted);
            const submissions = await prisma.publicationFormSubmission.findMany(
                {
                    where: { publicationFormId },
                },
            );
            expect(
                submissions.map((submission) => submission.status),
            ).not.toContain(PublicationFormSubmissionStatus.Withdrawn);
        });
    });
});
