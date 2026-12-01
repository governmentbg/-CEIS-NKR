import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    PublicationFormStatus,
    PublicationFormSubmissionStatus,
} from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { confirmProcedureGazettePublicationAction } from "../../application/confirm-procedure-gazette-publication/confirm-procedure-gazette-publication.action";
import { PublicationFormPublishedOpenProcedureSubmission } from "../../application/domain-event-handlers/publication-form-published-open-procedure-submission";
import { PublicationFormStatusChangedSyncProcedurePublication } from "../../application/domain-event-handlers/publication-form-status-changed-sync-procedure-publication";
import { withdrawProcedurePublicationAction } from "../../application/withdraw-procedure-publication/withdraw-procedure-publication.action";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { ProcedurePublicationStatus } from "../../domain/procedure-publication-status";
import { procedurePublicationReadOnlyRepository } from "../../infrastructure/procedure-publication-read-only-repository";
import {
    capturedStatusChangedEvent,
    confirmStateGazettePublication,
    createBelowThresholdPublication,
    createPublicationAwaitingConfirmation,
    stateGazetteIssue,
} from "./bgp001-publication-fixture";
import { procedurePublicationTestingRepository } from "./procedure-publication-testing-repository";

const futureIssueDate = new Date(Date.now() + 24 * 60 * 60 * 1000);

describe("confirmProcedureGazettePublicationAction for a bg:bgp001 notice", () => {
    describe("success", () => {
        it("records the issue, publishes the notice and opens the procedure for submissions", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();

            // Act
            const result = await confirmProcedureGazettePublicationAction({
                procedurePublicationId: publication.procedurePublicationId,
                stateGazetteIssueNumber: stateGazetteIssue.number,
                stateGazetteIssueDate: stateGazetteIssue.date,
            });

            // Assert
            expectSuccessResult(result);
            const publishedEvent = capturedStatusChangedEvent(
                publication.publicationFormId,
                PublicationFormStatus.Published,
            );
            await PublicationFormStatusChangedSyncProcedurePublication.handle(
                publishedEvent,
            );
            await PublicationFormPublishedOpenProcedureSubmission.handle(
                publishedEvent,
            );
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    publication.procedurePublicationId,
                );
            expect(link?.stateGazetteIssueNumber).toBe(
                stateGazetteIssue.number,
            );
            expect(link?.stateGazetteIssueDate).toEqual(stateGazetteIssue.date);
            expect(link?.status).toBe(ProcedurePublicationStatus.Published);
            const form =
                await procedurePublicationTestingRepository.findFormById(
                    publication.publicationFormId,
                );
            expect(form?.status).toBe(PublicationFormStatus.Published);
            const procedure = await procedureTestingRepository.findById(
                publication.procedureId,
            );
            expect(procedure?.status).toBe(ProcedureStatus.Open);
            expect(procedure?.batch?.publicationNumber).not.toBeNull();
        });

        // Opening the procedure is a queued handler's work, so there is a window
        // in which the officer has confirmed and the procedure still reads as
        // awaiting a publisher. The recorded issue is what closes it: stamped in
        // the same transaction as the publication, it says the officer is done
        // even before the worker runs, so they are not asked to confirm twice.
        it("reports the recorded issue before the queued handler opens the procedure", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();
            const result = await confirmProcedureGazettePublicationAction({
                procedurePublicationId: publication.procedurePublicationId,
                stateGazetteIssueNumber: stateGazetteIssue.number,
                stateGazetteIssueDate: stateGazetteIssue.date,
            });
            expectSuccessResult(result);

            // Act
            const notice =
                await procedurePublicationReadOnlyRepository.findGazetteStateByProcedureIdAndKind(
                    publication.procedureId,
                    ProcedurePublicationKind.ConcessionNotice,
                );

            // Assert
            expect(notice?.id).toBe(publication.procedurePublicationId);
            expect(notice?.stateGazetteIssueNumber).toBe(
                stateGazetteIssue.number,
            );
            expect(notice?.stateGazetteIssueDate).toEqual(
                stateGazetteIssue.date,
            );
            const procedure = await procedureTestingRepository.findById(
                publication.procedureId,
            );
            expect(procedure?.status).toBe(ProcedureStatus.PendingPublication);
        });
    });

    describe("failure", () => {
        it("rejects a second confirmation of the same notice", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();
            await confirmStateGazettePublication(publication);

            // Act
            const result = await confirmProcedureGazettePublicationAction({
                procedurePublicationId: publication.procedurePublicationId,
                stateGazetteIssueNumber: stateGazetteIssue.number,
                stateGazetteIssueDate: stateGazetteIssue.date,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        // The wire schema takes the field as the officer left it, so an
        // unanswered one reaches the entity and comes back as an issue against
        // the panel's own field rather than as a type mismatch no keyword
        // translates.
        it("rejects a blank issue number", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();

            // Act
            const result = await confirmProcedureGazettePublicationAction({
                procedurePublicationId: publication.procedurePublicationId,
                stateGazetteIssueNumber: "   ",
                stateGazetteIssueDate: stateGazetteIssue.date,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["stateGazetteIssueNumber"]],
            });
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    publication.procedurePublicationId,
                );
            expect(link?.stateGazetteIssueNumber).toBeNull();
            expect(link?.stateGazetteIssueDate).toBeNull();
        });

        it("rejects a missing issue date", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();

            // Act
            const result = await confirmProcedureGazettePublicationAction({
                procedurePublicationId: publication.procedurePublicationId,
                stateGazetteIssueNumber: stateGazetteIssue.number,
                stateGazetteIssueDate: null,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["stateGazetteIssueDate"]],
            });
        });

        it("rejects an issue dated in the future", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();

            // Act
            const result = await confirmProcedureGazettePublicationAction({
                procedurePublicationId: publication.procedurePublicationId,
                stateGazetteIssueNumber: stateGazetteIssue.number,
                stateGazetteIssueDate: futureIssueDate,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["stateGazetteIssueDate"]],
            });
        });

        it("rejects a notice whose procedure has never been published", async () => {
            // Arrange
            const publication = await createBelowThresholdPublication();

            // Act
            const result = await confirmProcedureGazettePublicationAction({
                procedurePublicationId: publication.procedurePublicationId,
                stateGazetteIssueNumber: stateGazetteIssue.number,
                stateGazetteIssueDate: stateGazetteIssue.date,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const procedure = await procedureTestingRepository.findById(
                publication.procedureId,
            );
            expect(procedure?.status).toBe(ProcedureStatus.Draft);
        });
    });
});

describe("withdrawProcedurePublicationAction for a bg:bgp001 notice", () => {
    describe("success", () => {
        it("reopens the notice and returns the procedure to draft", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();

            // Act
            const result = await withdrawProcedurePublicationAction({
                procedurePublicationId: publication.procedurePublicationId,
            });

            // Assert
            expectSuccessResult(result);
            const form =
                await procedurePublicationTestingRepository.findFormById(
                    publication.publicationFormId,
                );
            expect(form?.status).toBe(PublicationFormStatus.ReadyToSubmit);
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    publication.publicationFormId,
                );
            expect(submission?.status).toBe(
                PublicationFormSubmissionStatus.Withdrawn,
            );
            const procedure = await procedureTestingRepository.findById(
                publication.procedureId,
            );
            expect(procedure?.status).toBe(ProcedureStatus.Draft);
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    publication.procedurePublicationId,
                );
            expect(link?.stateGazetteIssueNumber).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects a withdrawal once the notice has been confirmed", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();
            await confirmStateGazettePublication(publication);

            // Act
            const result = await withdrawProcedurePublicationAction({
                procedurePublicationId: publication.procedurePublicationId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const form =
                await procedurePublicationTestingRepository.findFormById(
                    publication.publicationFormId,
                );
            expect(form?.status).toBe(PublicationFormStatus.Published);
        });
    });
});
