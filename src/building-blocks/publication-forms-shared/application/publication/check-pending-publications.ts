import "server-only";

import { executeInTransaction } from "../../../infrastructure/database";
import { queuedDomainEventDispatcher } from "../../../infrastructure/domain-events";
import { logger } from "../../../infrastructure/logging";
import type { PublicationForm } from "../../domain/publication-form";
import { PublicationFormStatus } from "../../domain/publication-form-status";
import type { PublicationFormSubmission } from "../../domain/publication-form-submission";
import { PublicationFormSubmissionStatus } from "../../domain/publication-form-submission-status";
import { publicationFormRepository } from "../../infrastructure/publication-form-repository";
import { publicationFormSubmissionRepository } from "../../infrastructure/publication-form-submission-repository";
import {
    getProviderForFormKey,
    listProviders,
} from "../providers/provider-registry";
import type { PublicationFormPublicationStatus } from "../providers/publication-form-provider";

// Each provider status query is a sequential external HTTP call, so a sweep
// processes at most this many submissions; older attempts go first and the
// rest wait for the next scheduled run.
const maxSubmissionsPerSweep = 100;

export interface CheckPendingPublicationsSummary {
    readonly checked: number;
    readonly published: number;
    readonly notPublished: number;
    readonly publicationFailed: number;
    readonly stillPending: number;
    readonly failed: number;
}

// The scheduled follow-up to a successful hand-over: asks each provider that
// supports it whether a submitted notice has been published. Submissions are
// processed independently and sequentially — one failing status query is
// logged and retried on the next run without blocking the rest, and the
// provider (TED) prefers sequential requests.
//
// The scheduled worker calls this with no argument, sweeping every pending
// submission. `publicationFormIds` scopes the sweep to specific forms so
// parallel integration tests each drive only their own notice and never race
// on the shared database; it must stay unset in production.
export async function checkPendingPublications(
    publicationFormIds?: readonly string[],
): Promise<CheckPendingPublicationsSummary> {
    const checkableKinds = listProviders()
        .filter((provider) => provider.checkPublicationStatus)
        .map((provider) => provider.kind);

    const summary = {
        checked: 0,
        published: 0,
        notPublished: 0,
        publicationFailed: 0,
        stillPending: 0,
        failed: 0,
    };

    if (checkableKinds.length === 0) {
        return summary;
    }

    const submissions =
        await publicationFormSubmissionRepository.findManyByStatusAndFormKinds(
            PublicationFormSubmissionStatus.Submitted,
            checkableKinds,
            maxSubmissionsPerSweep,
            publicationFormIds,
        );

    for (const submission of submissions) {
        summary.checked += 1;

        // Each submission is checked independently: an unexpected failure on one
        // — a status transition or its event dispatch — must not abort the sweep
        // and strand the submissions still queued behind it. checkSubmission
        // already maps handled errors to the "failed" outcome; this guards the
        // paths that can still throw.
        try {
            const outcome = await checkSubmission(submission);

            summary[outcome] += 1;
        } catch (error) {
            logger.error(
                error,
                "publication-forms.publication-check.submission-failed",
                {
                    submissionId: submission.id,
                    publicationFormId: submission.publicationFormId,
                },
            );

            summary.failed += 1;
        }
    }

    return summary;
}

async function checkSubmission(
    submission: PublicationFormSubmission,
): Promise<
    | "published"
    | "notPublished"
    | "publicationFailed"
    | "stillPending"
    | "failed"
> {
    const form = await publicationFormRepository.findById(
        submission.publicationFormId,
    );

    // An attempt whose form is gone or moved on without it can never resolve,
    // so it is closed as failed instead of occupying every future sweep.
    if (form?.status !== PublicationFormStatus.Submitted) {
        logger.warn(
            "Skipping a publication check: the submission's form is missing or no longer awaits publication.",
            {
                submissionId: submission.id,
                publicationFormId: submission.publicationFormId,
                formStatus: form?.status ?? null,
            },
        );

        const failResult = submission.markFailed();

        if (!failResult.isSuccess) {
            return "failed";
        }

        await executeInTransaction(
            async () =>
                await publicationFormSubmissionRepository.update(submission),
        );

        return "failed";
    }

    const provider = getProviderForFormKey(form.formKey);

    if (!provider?.checkPublicationStatus) {
        return "stillPending";
    }

    if (!submission.externalId) {
        logger.error(
            new Error("Submitted publication form has no external notice id."),
            "The submission's publication status cannot be checked.",
            { submissionId: submission.id, publicationFormId: form.id },
        );

        return "failed";
    }

    let status: PublicationFormPublicationStatus;

    try {
        status = await provider.checkPublicationStatus(submission.externalId);
    } catch (error) {
        logger.error(error, "Publication status check with provider failed.", {
            submissionId: submission.id,
            publicationFormId: form.id,
            formKey: form.formKey,
        });

        return "failed";
    }

    if (status.outcome === "published") {
        return applyPublished(form, submission, status);
    }

    if (status.outcome === "notPublished") {
        return applyNotPublished(form, submission, status);
    }

    if (status.outcome === "validationFailed") {
        return applyValidationFailed(form, submission, status);
    }

    return "stillPending";
}

async function applyPublished(
    form: PublicationForm,
    submission: PublicationFormSubmission,
    status: Extract<PublicationFormPublicationStatus, { outcome: "published" }>,
): Promise<"published" | "failed"> {
    const publishedAt = status.publishedAt ?? new Date();

    if (!status.publishedAt) {
        logger.warn(
            "The provider reported a published notice without a publication date; stamping the sweep time instead.",
            { submissionId: submission.id, publicationFormId: form.id },
        );
    }

    const submissionResult = submission.markPublished(
        status.publicationNumber,
        publishedAt,
        status.rawResponse,
    );
    const formResult = form.markPublished(publishedAt);

    if (!submissionResult.isSuccess || !formResult.isSuccess) {
        logPersistFailure(form, submission, "published");

        return "failed";
    }

    await executeInTransaction(async () => {
        await publicationFormSubmissionRepository.update(submission);
        await publicationFormRepository.update(form);
        await queuedDomainEventDispatcher.dispatchMany(
            formResult.value.domainEvents,
        );
    });

    return "published";
}

// A notice that terminally missed publication (stopped, refused, or removed)
// reopens the form so the author can fix and resubmit; the attempt keeps its
// rejection record.
async function applyNotPublished(
    form: PublicationForm,
    submission: PublicationFormSubmission,
    status: Extract<
        PublicationFormPublicationStatus,
        { outcome: "notPublished" }
    >,
): Promise<"notPublished" | "failed"> {
    const submissionResult = submission.markRejected(status.rawResponse);
    const formResult = form.returnToReadyToSubmit();

    if (!submissionResult.isSuccess || !formResult.isSuccess) {
        logPersistFailure(form, submission, "notPublished");

        return "failed";
    }

    await executeInTransaction(async () => {
        await publicationFormSubmissionRepository.update(submission);
        await publicationFormRepository.update(form);
        await queuedDomainEventDispatcher.dispatchMany(
            formResult.value.domainEvents,
        );
    });

    return "notPublished";
}

// TED's own validation refused the notice, so the answers themselves need
// fixing: the form and the attempt both land in the dedicated publication
// failure status, from which the author can edit and submit again.
async function applyValidationFailed(
    form: PublicationForm,
    submission: PublicationFormSubmission,
    status: Extract<
        PublicationFormPublicationStatus,
        { outcome: "validationFailed" }
    >,
): Promise<"publicationFailed" | "failed"> {
    const submissionResult = submission.markPublicationFailed(
        status.rawResponse,
    );
    const formResult = form.markPublicationFailed();

    if (!submissionResult.isSuccess || !formResult.isSuccess) {
        logPersistFailure(form, submission, "publicationFailed");

        return "failed";
    }

    await executeInTransaction(async () => {
        await publicationFormSubmissionRepository.update(submission);
        await publicationFormRepository.update(form);
        await queuedDomainEventDispatcher.dispatchMany(
            formResult.value.domainEvents,
        );
    });

    return "publicationFailed";
}

function logPersistFailure(
    form: PublicationForm,
    submission: PublicationFormSubmission,
    outcome: "published" | "notPublished" | "publicationFailed",
): void {
    logger.error(
        new Error("Publication status transition was rejected."),
        "The provider reported a publication outcome the entities cannot apply.",
        {
            submissionId: submission.id,
            publicationFormId: form.id,
            outcome,
            submissionStatus: submission.status,
            formStatus: form.status,
        },
    );
}
