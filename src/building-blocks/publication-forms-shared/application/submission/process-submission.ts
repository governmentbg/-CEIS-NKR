import "server-only";

import { keywords } from "../../../domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "../../../domain/result";
import { queuedDomainEventDispatcher } from "../../../infrastructure/domain-events";
import { logger } from "../../../infrastructure/logging";
import type { PublicationForm } from "../../domain/publication-form";
import { PublicationFormStatus } from "../../domain/publication-form-status";
import type { PublicationFormSubmission } from "../../domain/publication-form-submission";
import { PublicationFormSubmissionStatus } from "../../domain/publication-form-submission-status";
import { publicationFormRepository } from "../../infrastructure/publication-form-repository";
import { publicationFormSubmissionRepository } from "../../infrastructure/publication-form-submission-repository";
import { getProviderForFormKey } from "../providers/provider-registry";
import type { AwaitsPublicationConfirmationOptions } from "../providers/publication-form-provider";

export interface ProcessSubmissionOutcome {
    readonly outcome: "submitted" | "rejected" | "failed" | "skipped";
    readonly formStatus: PublicationFormStatus;
}

// What the form's owner knows about the instance and the form does not, for a
// provider whose confirmation answer depends on it. `holdPublication` is the
// owner's alone and never reaches the provider: it parks a form that would
// otherwise publish at submit while a companion form of the same owner is still
// out with an external publisher, so the owner can complete or unwind it on the
// companion's outcome (docs/adr/0023-zk-annex4-exception-concessions.md).
export type ProcessSubmissionOptions = Pick<
    AwaitsPublicationConfirmationOptions,
    "concessionLaw"
> & {
    readonly holdPublication?: boolean;
};

// Performs the external side of a scheduled submission attempt, and completes
// it as published where the provider has no counterparty to wait for. Runs
// inside the domain-event worker's per-handler transaction, so it opens none;
// every path persists a coherent state instead of throwing — the domain-events
// queue does not retry, and a throw would strand the form in Submitting.
export async function processSubmission(
    submissionId: string,
    options?: ProcessSubmissionOptions,
): Promise<Result<ProcessSubmissionOutcome>> {
    const submission =
        await publicationFormSubmissionRepository.findById(submissionId);

    if (!submission) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: keywords.publicationForms.errors.notFound,
            resource: "publicationFormSubmission",
        });
    }

    const form = await publicationFormRepository.findById(
        submission.publicationFormId,
    );

    if (!form) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: keywords.publicationForms.errors.notFound,
            resource: "publicationForm",
        });
    }

    if (
        submission.status !== PublicationFormSubmissionStatus.Submitting ||
        form.status !== PublicationFormStatus.Submitting
    ) {
        return success({ outcome: "skipped", formStatus: form.status });
    }

    const provider = getProviderForFormKey(form.formKey);

    if (!provider?.submit) {
        logger.error(
            new Error("No provider supports submitting this form key."),
            "Publication form submission cannot be sent to the provider.",
            { submissionId, publicationFormId: form.id, formKey: form.formKey },
        );

        return recoverToReadyToSubmit(form, submission, "failed", () =>
            submission.markFailed(),
        );
    }

    // Only a provider that serializes its notice can be missing the artifact it
    // sends; one that transmits nothing has none to miss.
    if (provider.serializeOutput && !submission.serializedOutput) {
        logger.error(
            new Error("Scheduled submission has no serialized notice output."),
            "Publication form submission cannot be sent to the provider.",
            { submissionId, publicationFormId: form.id },
        );

        return recoverToReadyToSubmit(form, submission, "failed", () =>
            submission.markFailed(),
        );
    }

    if (!submission.noticeAuthorEmail) {
        logger.error(
            new Error("Scheduled submission has no notice author email."),
            "Publication form submission cannot be sent to the provider.",
            { submissionId, publicationFormId: form.id },
        );

        return recoverToReadyToSubmit(form, submission, "failed", () =>
            submission.markFailed(),
        );
    }

    let receipt: Awaited<ReturnType<typeof provider.submit>>;

    try {
        receipt = await provider.submit(
            submission.serializedOutput,
            submission.noticeAuthorEmail,
        );
    } catch (error) {
        logger.error(error, "Publication form submission to provider failed.", {
            submissionId,
            publicationFormId: form.id,
            formKey: form.formKey,
        });

        return recoverToReadyToSubmit(form, submission, "failed", () =>
            submission.markFailed(),
        );
    }

    if (receipt.outcome === "rejected") {
        logger.warn(
            "Publication form submission was rejected by the provider.",
            { submissionId, publicationFormId: form.id, formKey: form.formKey },
        );

        return recoverToReadyToSubmit(form, submission, "rejected", () =>
            submission.markRejected(receipt.rawResponse),
        );
    }

    // An unknown outcome means the provider may already hold the notice, so
    // reopening the form for a resubmission could publish a duplicate. The
    // attempt is recorded as submitted instead: the publication status polling
    // reconciles it — a received notice resolves normally, and one the
    // provider never got stays visibly pending for an operator to resolve.
    if (receipt.outcome === "unknown") {
        logger.error(
            new Error("Publication form submission outcome is unknown."),
            "The provider may have received the notice; the attempt is left to publication polling to reconcile.",
            { submissionId, publicationFormId: form.id, formKey: form.formKey },
        );
    }

    const submittedResult = submission.markSubmitted(
        receipt.externalId,
        receipt.rawResponse,
    );

    if (!submittedResult.isSuccess) {
        return submittedResult;
    }

    const formSubmittedResult = form.markSubmitted();

    if (!formSubmittedResult.isSuccess) {
        return formSubmittedResult;
    }

    // A provider with no publication status to ask about has no counterparty
    // that could still refuse the notice: the accepted hand-over is itself the
    // publication, so the attempt completes here instead of waiting for a status
    // sweep with nothing to ask.
    //
    // Unless the form waits for an officer instead. A notice announced out of
    // band — a Държавен вестник issue no service reports — has a confirmer even
    // though it has no counterparty, so it parks at Submitted until that person
    // acts. Only an instance the provider names opts in — the form key alone
    // cannot decide it, since a corrigendum reuses its original's key and one
    // concession form serves laws with different regimes — and every other one
    // takes the branch above exactly as before. Unless the owner holds it,
    // likewise: a form whose companion is still with an external publisher
    // parks until that publisher answers.
    if (
        !provider.checkPublicationStatus &&
        !provider.awaitsPublicationConfirmation?.(form.formKey, {
            concessionLaw: options?.concessionLaw,
            isCorrigendum: form.isCorrigendum,
        }) &&
        !options?.holdPublication
    ) {
        return publishWithoutExternalCounterparty(
            form,
            submission,
            receipt.rawResponse,
        );
    }

    await publicationFormSubmissionRepository.update(submission);
    await publicationFormRepository.update(form);

    return success({ outcome: "submitted", formStatus: form.status });
}

// Completes the transition the polling sweep performs for an externally
// published notice. The publication number is not the provider's to give: a
// Bulgarian notice's number is minted procedure-side off the Published event.
async function publishWithoutExternalCounterparty(
    form: PublicationForm,
    submission: PublicationFormSubmission,
    providerResponse: unknown,
): Promise<Result<ProcessSubmissionOutcome>> {
    const publishedAt = new Date();
    const submissionResult = submission.markPublished(
        null,
        publishedAt,
        providerResponse,
    );

    if (!submissionResult.isSuccess) {
        return submissionResult;
    }

    const formResult = form.markPublished(publishedAt);

    if (!formResult.isSuccess) {
        return formResult;
    }

    await publicationFormSubmissionRepository.update(submission);
    await publicationFormRepository.update(form);
    await queuedDomainEventDispatcher.dispatchMany(
        formResult.value.domainEvents,
    );

    return success({ outcome: "submitted", formStatus: form.status });
}

// A terminally unsuccessful attempt returns the form to the ReadyToSubmit
// checkpoint: the author can submit again (validation is skipped, a fresh
// attempt row is created) while this attempt keeps its failure record.
async function recoverToReadyToSubmit(
    form: PublicationForm,
    submission: PublicationFormSubmission,
    outcome: "rejected" | "failed",
    markSubmission: () => Result,
): Promise<Result<ProcessSubmissionOutcome>> {
    const markResult = markSubmission();

    if (!markResult.isSuccess) {
        return markResult;
    }

    const returnResult = form.returnToReadyToSubmit();

    if (!returnResult.isSuccess) {
        return returnResult;
    }

    await publicationFormSubmissionRepository.update(submission);
    await publicationFormRepository.update(form);

    return success({ outcome, formStatus: form.status });
}
