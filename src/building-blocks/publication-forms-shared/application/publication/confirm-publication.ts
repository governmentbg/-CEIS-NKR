import "server-only";

import { keywords } from "../../../domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "../../../domain/result";
import { executeInTransaction } from "../../../infrastructure/database";
import { queuedDomainEventDispatcher } from "../../../infrastructure/domain-events";
import { publicationFormRepository } from "../../infrastructure/publication-form-repository";
import { publicationFormSubmissionRepository } from "../../infrastructure/publication-form-submission-repository";

// The officer-invoked sibling of checkPendingPublications, for a notice whose
// publication no service will ever report: the person who saw it appear says
// so, and that completes the same transition the sweep completes for an
// externally published one. Everything downstream — the status-changed event,
// the owner reaching its open state, the published-identity stamp — is
// therefore unchanged.
//
// `publishedAt` is the moment of confirmation rather than the date the notice
// was announced: the announcement date is a fact about the issue that carried
// it, recorded by the caller alongside its own data, and it drives nothing here.
//
// A held internal form is confirmed the same way by its owner once its
// external companion publishes: the companion's `publishedAt` is passed so both
// forms, and whatever the owner mints off them, agree on the date, and the
// attempt records that the companion rather than an officer confirmed it
// (docs/adr/0023-zk-annex4-exception-concessions.md).
export interface ConfirmPublicationOptions {
    readonly publishedAt?: Date;
    readonly confirmedBy?: "officer" | "companion";
}

export async function confirmPublication(
    publicationFormId: string,
    options?: ConfirmPublicationOptions,
): Promise<Result> {
    const [form, submission] = await Promise.all([
        publicationFormRepository.findById(publicationFormId),
        publicationFormSubmissionRepository.findSubmittedByFormId(
            publicationFormId,
        ),
    ]);

    if (!form || !submission) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: keywords.publicationForms.errors.notFound,
            resource: "publicationForm",
        });
    }

    const publishedAt = options?.publishedAt ?? new Date();

    const submissionResult = submission.markPublished(null, publishedAt, {
        confirmedBy: options?.confirmedBy ?? "officer",
    });
    if (!submissionResult.isSuccess) {
        return submissionResult;
    }

    const formResult = form.markPublished(publishedAt);
    if (!formResult.isSuccess) {
        return formResult;
    }

    await executeInTransaction(async () => {
        await publicationFormSubmissionRepository.update(submission);
        await publicationFormRepository.update(form);
        await queuedDomainEventDispatcher.dispatchMany(
            formResult.value.domainEvents,
        );
    });

    return success();
}

// The other way out for a notice awaiting an officer's confirmation: it is
// taken back, the form reopens for editing, and the attempt keeps its own
// terminal record so the audit trail can tell a withdrawal from a failure. The
// caller returns its own owner to draft in the same ambient transaction, which
// is why the event is marked withdrawn — see isFailedPublicationAttempt.
export async function withdrawPublication(
    publicationFormId: string,
): Promise<Result> {
    const [form, submission] = await Promise.all([
        publicationFormRepository.findById(publicationFormId),
        publicationFormSubmissionRepository.findSubmittedByFormId(
            publicationFormId,
        ),
    ]);

    if (!form || !submission) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: keywords.publicationForms.errors.notFound,
            resource: "publicationForm",
        });
    }

    const submissionResult = submission.markWithdrawn();
    if (!submissionResult.isSuccess) {
        return submissionResult;
    }

    const formResult = form.withdraw();
    if (!formResult.isSuccess) {
        return formResult;
    }

    await executeInTransaction(async () => {
        await publicationFormSubmissionRepository.update(submission);
        await publicationFormRepository.update(form);
        await queuedDomainEventDispatcher.dispatchMany(
            formResult.value.domainEvents,
        );
    });

    return success();
}
