import "server-only";

import { keywords } from "../../../domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "../../../domain/result";
import {
    executeInTransaction,
    isUniqueConstraintViolation,
} from "../../../infrastructure/database";
import { queuedDomainEventDispatcher } from "../../../infrastructure/domain-events";
import { logger } from "../../../infrastructure/logging";
import {
    areAnswersEquivalent,
    type PublicationFormBindingResolver,
    type PublicationFormValidationReport,
} from "../../domain";
import { PublicationFormStatus } from "../../domain/publication-form-status";
import { PublicationFormSubmission } from "../../domain/publication-form-submission";
import { PublicationFormSubmissionStatus } from "../../domain/publication-form-submission-status";
import { publicationFormRepository } from "../../infrastructure/publication-form-repository";
import { publicationFormSubmissionRepository } from "../../infrastructure/publication-form-submission-repository";
import {
    collectReadOnlyRelease,
    computeBoundValues,
    getActiveFormBindings,
    mergeBoundValues,
} from "../bindings/form-bindings";
import { getProviderForFormKey } from "../providers/provider-registry";
import type { SerializedOutput } from "../providers/publication-form-provider";
import { checkSubmittableStatus } from "./submittable-status";
import { validateAnswersWithProvider } from "./validate-draft";

export type SubmitDraftOutcome =
    | { readonly outcome: "submitted"; readonly submissionId: string }
    | {
          readonly outcome: "validationFailed";
          readonly report: PublicationFormValidationReport;
      };

export interface SubmitDraftOptions {
    // Runs inside the hand-over's write transaction, so an owner's mirror of
    // the form's status commits together with the form and the submitted
    // event. Written afterwards instead, the mirror could land after the
    // worker had already completed the pass and overwrite its final status.
    readonly onSubmitted?: () => Promise<void>;
}

// The single submission entry point: validates against the provider, promotes
// the form through ReadyToSubmit into Submitting, snapshots the attempt and
// schedules the external submission — so the answers a submission carries are
// always exactly the answers that passed validation, without the ones a draft
// keeps behind a closed gate. Validation is skipped
// only for a ReadyToSubmit form whose freshly resolved bound values still
// match the certified answers, and only where the provider's rules depend on
// nothing but those answers; any drift — or a provider that validates against
// the current day — voids the checkpoint and revalidates.
// The provider validation is an external HTTP call and runs outside the write
// transaction.
export async function submitDraft(
    publicationFormId: string,
    noticeAuthorEmail: string,
    resolver?: PublicationFormBindingResolver,
    options?: SubmitDraftOptions,
): Promise<Result<SubmitDraftOutcome>> {
    const form = await publicationFormRepository.findById(publicationFormId);

    if (!form) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: keywords.publicationForms.errors.notFound,
            resource: "publicationForm",
        });
    }

    const statusResult = checkSubmittableStatus(form);

    if (!statusResult.isSuccess) {
        return statusResult;
    }

    const provider = getProviderForFormKey(form.formKey);
    const activeBindings = getActiveFormBindings(form.formKey, resolver);
    const boundValues = await computeBoundValues(
        form.answers,
        activeBindings.bindings,
        resolver,
    );
    const boundAnswers = mergeBoundValues(form.answers, boundValues);
    const mergedAnswers =
        provider?.clearHiddenAnswers?.(boundAnswers) ?? boundAnswers;

    const holdsValidCheckpoint =
        form.status === PublicationFormStatus.ReadyToSubmit &&
        areAnswersEquivalent(mergedAnswers, form.answers) &&
        provider?.validationDependsOnCurrentDate !== true;

    if (!holdsValidCheckpoint) {
        const validationResult = await validateAnswersWithProvider(
            form,
            mergedAnswers,
            collectReadOnlyRelease(
                form.formKey,
                activeBindings,
                boundValues,
                resolver,
            ),
        );

        if (!validationResult.isSuccess) {
            return validationResult;
        }

        if (!validationResult.value.passed) {
            return success({
                outcome: "validationFailed" as const,
                report: validationResult.value,
            });
        }
    }

    // The bake may demote a drifted checkpoint back to Draft, but the form
    // advances to Submitting in this same operation, so the transient
    // demotion's status-changed events are deliberately not dispatched.
    const bakeResult = form.updateAnswers(mergedAnswers);

    if (!bakeResult.isSuccess) {
        return bakeResult;
    }

    const beginResult = form.beginSubmitting();

    if (!beginResult.isSuccess) {
        return beginResult;
    }

    const latestAttempt =
        await publicationFormSubmissionRepository.findLatestAttempt(form.id);
    const submissionResult = PublicationFormSubmission.create({
        publicationFormId: form.id,
        attempt: latestAttempt + 1,
        providerVersion: form.providerVersion,
        noticeAuthorEmail,
        submittedAnswers: form.answers,
        status: PublicationFormSubmissionStatus.Submitting,
    });

    if (!submissionResult.isSuccess) {
        return submissionResult;
    }

    const { submission, domainEvents } = submissionResult.value;

    // eForms notices are serialized to UBL and stored as the immutable record of
    // what this attempt sends to TED; BG forms have no serializer and skip this.
    if (provider?.serializeOutput) {
        let output: SerializedOutput;

        try {
            output = await provider.serializeOutput(
                submission.submittedAnswers,
            );
        } catch (error) {
            logger.error(
                error,
                "Publication form serialization by the provider failed.",
                { publicationFormId: form.id, formKey: form.formKey },
            );

            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.publicationForms.errors.validationServiceError,
            });
        }

        const attachResult = submission.attachSerializedOutput(output.content);

        if (!attachResult.isSuccess) {
            return attachResult;
        }
    }

    // Deliberately not an optimistic write: the submit is the winning write
    // (concurrent syncs, saves and validate promotes are guarded to lose) and
    // a racing second submit is stopped by the (publicationFormId, attempt)
    // unique constraint, which rolls this update back with it and surfaces
    // as an in-flight submission.
    try {
        await executeInTransaction(async () => {
            await publicationFormRepository.update(form);
            await publicationFormSubmissionRepository.create(submission);
            await options?.onSubmitted?.();
            await queuedDomainEventDispatcher.dispatchMany(domainEvents);
        });
    } catch (error) {
        if (isUniqueConstraintViolation(error)) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.publicationForms.errors.submissionInFlight,
            });
        }

        throw error;
    }

    return success({
        outcome: "submitted" as const,
        submissionId: submission.id,
    });
}
