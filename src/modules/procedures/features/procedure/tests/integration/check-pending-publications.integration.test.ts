import { beforeEach, describe, expect, it } from "vitest";

import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
    PublicationFormSubmittedEvent,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import {
    expectSubmittedExternalId,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { capturedDomainEvents } from "@/tests/integration/context";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import {
    acceptedSubmitResponse,
    mockNoticeStatusFailureFor,
    mockNoticeStatusFor,
    noticeStatusMock,
    noticeStatusResponse,
    passingSvrlBody,
    submitMock,
    validateMock,
} from "@/tests/integration/ted-enotice-client-test-double";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createProcedurePublicationAction } from "../../../procedure-publication";
import { PublicationFormPublishedOpenProcedureSubmission } from "../../../procedure-publication/application/domain-event-handlers/publication-form-published-open-procedure-submission";
import { PublicationFormStatusChangedSyncProcedurePublication } from "../../../procedure-publication/application/domain-event-handlers/publication-form-status-changed-sync-procedure-publication";
import { PublicationFormSubmittedSubmitToTed } from "../../../procedure-publication/application/domain-event-handlers/publication-form-submitted-submit-to-ted";
import { submitProcedurePublicationAction } from "../../../procedure-publication/application/submit-procedure-publication/submit-procedure-publication.action";
import { createProcedureAction } from "../../application/create-procedure/create-procedure.action";
import { ProcedureStatus } from "../../domain/procedure-status";
import { answerStandardRegimeSubject } from "./procedure-initial-data-factory";
import { procedureTestingRepository } from "./procedure-testing-repository";

// Drives a publication through the full submit flow (validate, hand over to
// TED, mark submitted) so the check under test finds a submission genuinely
// awaiting TED's publication decision.
async function submitToTed(): Promise<{
    procedureId: string;
    publicationFormId: string;
    tedSubmissionId: string;
}> {
    const { concedentId } = await createConcedent({
        organizationName: uniqueName("PubCheck Municipality"),
        concedentName: uniqueName("PubCheck Roads Concedent"),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedentId);

    const createProcedureResult = await createProcedureAction({
        concessionName: uniqueName("PubCheck Concession"),
        isAboveEuropeanThreshold: true,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(createProcedureResult);
    const { procedureId } = createProcedureResult.value;

    await answerStandardRegimeSubject(procedureId);
    const createPublicationResult = await createProcedurePublicationAction({
        procedureId,
    });
    expectSuccessResult(createPublicationResult);

    validateMock.mockResolvedValue(passingSvrlBody());
    submitMock.mockResolvedValue(acceptedSubmitResponse());
    const submitResult = await submitProcedurePublicationAction({
        procedurePublicationId:
            createPublicationResult.value.procedurePublicationId,
    });
    expectSuccessResult(submitResult);
    if (submitResult.value.outcome !== "submitted") {
        throw new Error("Expected the publication submit to be scheduled.");
    }

    const form =
        await procedureTestingRepository.findLinkedPublicationForm(procedureId);
    if (!form) {
        throw new Error("Expected a linked publication form.");
    }

    await PublicationFormSubmittedSubmitToTed.handle(
        PublicationFormSubmittedEvent.create({
            publicationFormId: form.id,
            submissionId: submitResult.value.submissionId,
        }),
    );

    const submission = await procedureTestingRepository.findLatestSubmission(
        form.id,
    );

    return {
        procedureId,
        publicationFormId: form.id,
        tedSubmissionId: expectSubmittedExternalId(submission),
    };
}

function capturedStatusChangedEvent(
    publicationFormId: string,
    status: PublicationFormStatus,
): PublicationFormStatusChangedEvent | undefined {
    return capturedDomainEvents.find(
        (event) =>
            event.type === PublicationFormStatusChangedEvent.type &&
            event.payload.publicationFormId === publicationFormId &&
            event.payload.status === status,
    ) as unknown as PublicationFormStatusChangedEvent | undefined;
}

beforeEach(() => {
    validateMock.mockReset();
    submitMock.mockReset();
    noticeStatusMock.mockReset();
});

describe("publicationFormService.checkPendingPublications", () => {
    describe("success", () => {
        it("publishes the submission and form and syncs the link when TED reports the notice published", async () => {
            // Arrange
            const { procedureId, publicationFormId, tedSubmissionId } =
                await submitToTed();
            const publicationNumber = "00123456-2026";
            mockNoticeStatusFor(
                tedSubmissionId,
                noticeStatusResponse("PUBLISHED", publicationNumber),
            );

            // Act
            await publicationFormService.checkPendingPublications([
                publicationFormId,
            ]);

            // Assert
            expect(noticeStatusMock).toHaveBeenCalledWith({
                noticeId: tedSubmissionId,
            });
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    publicationFormId,
                );
            expect(submission?.status).toBe("published");
            expect(submission?.externalPublicationNumber).toBe(
                publicationNumber,
            );
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(form?.status).toBe("published");

            // The dispatched status-changed event drives the procedures
            // reactions the domain-event worker would run.
            const publishedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Published,
            );
            expect(publishedEvent).toBeDefined();
            if (!publishedEvent) {
                throw new Error("Expected a published status-changed event.");
            }
            await PublicationFormStatusChangedSyncProcedurePublication.handle(
                publishedEvent,
            );
            const link =
                await procedureTestingRepository.findProcedurePublication(
                    procedureId,
                );
            expect(link?.status).toBe("published");
        });

        it("keeps a submission that TED still lists as submitted awaiting the next check", async () => {
            // Arrange
            const { procedureId, publicationFormId, tedSubmissionId } =
                await submitToTed();
            mockNoticeStatusFor(
                tedSubmissionId,
                noticeStatusResponse("SUBMITTED"),
            );

            // Act
            await publicationFormService.checkPendingPublications([
                publicationFormId,
            ]);

            // Assert
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    publicationFormId,
                );
            expect(submission?.status).toBe("submitted");
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(form?.status).toBe("submitted");
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Draft);
        });

        it("records a rejected submission and reopens the form when TED stopped the notice", async () => {
            // Arrange
            const { procedureId, publicationFormId, tedSubmissionId } =
                await submitToTed();
            mockNoticeStatusFor(
                tedSubmissionId,
                noticeStatusResponse("STOPPED"),
            );

            // Act
            await publicationFormService.checkPendingPublications([
                publicationFormId,
            ]);

            // Assert
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    publicationFormId,
                );
            expect(submission?.status).toBe("rejected");
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(form?.status).toBe("ready_to_submit");

            // The demotion event syncs the link mirror but must not open the
            // procedure for submissions.
            const reopenedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.ReadyToSubmit,
            );
            expect(reopenedEvent).toBeDefined();
            if (!reopenedEvent) {
                throw new Error(
                    "Expected a ready-to-submit status-changed event.",
                );
            }
            await PublicationFormStatusChangedSyncProcedurePublication.handle(
                reopenedEvent,
            );
            await PublicationFormPublishedOpenProcedureSubmission.handle(
                reopenedEvent,
            );
            const link =
                await procedureTestingRepository.findProcedurePublication(
                    procedureId,
                );
            expect(link?.status).toBe("ready_to_submit");
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Draft);
        });

        it("parks the submission and form in publication-failed and lets the author submit again when TED's validation refused the notice", async () => {
            // Arrange
            const { procedureId, publicationFormId, tedSubmissionId } =
                await submitToTed();
            mockNoticeStatusFor(
                tedSubmissionId,
                noticeStatusResponse("VALIDATION_FAILED"),
            );

            // Act
            await publicationFormService.checkPendingPublications([
                publicationFormId,
            ]);

            // Assert
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    publicationFormId,
                );
            expect(submission?.status).toBe("publication_failed");
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(form?.status).toBe("publication_failed");

            // The failure event syncs the link mirror but must not open the
            // procedure for submissions.
            const failedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.PublicationFailed,
            );
            expect(failedEvent).toBeDefined();
            if (!failedEvent) {
                throw new Error(
                    "Expected a publication-failed status-changed event.",
                );
            }
            await PublicationFormStatusChangedSyncProcedurePublication.handle(
                failedEvent,
            );
            await PublicationFormPublishedOpenProcedureSubmission.handle(
                failedEvent,
            );
            const link =
                await procedureTestingRepository.findProcedurePublication(
                    procedureId,
                );
            expect(link?.status).toBe("publication_failed");
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Draft);
            if (!link) {
                throw new Error("Expected a procedure publication link.");
            }

            // Act — the author tries again from the failure status.
            validateMock.mockResolvedValue(passingSvrlBody());
            submitMock.mockResolvedValue(acceptedSubmitResponse());
            const resubmitResult = await submitProcedurePublicationAction({
                procedurePublicationId: link.id,
            });

            // Assert — a fresh attempt is scheduled.
            expectSuccessResult(resubmitResult);
            expect(resubmitResult.value.outcome).toBe("submitted");
            const resubmittedForm =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(resubmittedForm?.status).toBe("submitting");
        });

        it("leaves the submission untouched when the TED status query fails", async () => {
            // Arrange
            const { procedureId, publicationFormId, tedSubmissionId } =
                await submitToTed();
            mockNoticeStatusFailureFor(
                tedSubmissionId,
                new Error("TED is unreachable."),
            );

            // Act
            await publicationFormService.checkPendingPublications([
                publicationFormId,
            ]);

            // Assert
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    publicationFormId,
                );
            expect(submission?.status).toBe("submitted");
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(form?.status).toBe("submitted");
        });
    });
});

describe("PublicationFormPublishedOpenProcedureSubmission", () => {
    describe("failure", () => {
        it("throws for a published notice whose procedure never entered publication", async () => {
            // Arrange
            const { procedureId, publicationFormId, tedSubmissionId } =
                await submitToTed();
            mockNoticeStatusFor(
                tedSubmissionId,
                noticeStatusResponse("PUBLISHED", "00123457-2026"),
            );
            await publicationFormService.checkPendingPublications([
                publicationFormId,
            ]);
            const publishedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Published,
            );
            if (!publishedEvent) {
                throw new Error("Expected a published status-changed event.");
            }

            // Act + Assert
            await expect(
                PublicationFormPublishedOpenProcedureSubmission.handle(
                    publishedEvent,
                ),
            ).rejects.toThrow(procedureId);
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Draft);
        });
    });
});
