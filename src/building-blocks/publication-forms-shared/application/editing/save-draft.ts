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
import {
    isValidAnswerKey,
    type PublicationFormAnswers,
    type PublicationFormBindingResolver,
} from "../../domain";
import { publicationFormRepository } from "../../infrastructure/publication-form-repository";
import {
    applyAppOwnedAnswers,
    applyCorrigendumChangeAnswers,
    computeBoundValues,
    getActiveFormBindings,
    mergeBoundValues,
} from "../bindings/form-bindings";

const maxSaveAttempts = 2;

export async function saveDraft(
    publicationFormId: string,
    answers: PublicationFormAnswers,
    resolver?: PublicationFormBindingResolver,
): Promise<Result> {
    const hasMalformedAnswerKey = Object.keys(answers.values).some(
        (key) => !isValidAnswerKey(key),
    );

    if (hasMalformedAnswerKey) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: keywords.publicationForms.errors.invalid,
            resource: "publicationForm",
        });
    }

    // A save can race the other form writers (a submit promoting the form
    // into Submitting, a background bound-value sync). A stale write must not
    // overwrite that newer state, so it retries from a fresh read — the
    // domain then re-checks editability — and a form that keeps changing
    // concurrently fails instead of losing the newer writes.
    for (let attempt = 0; attempt < maxSaveAttempts; attempt += 1) {
        const form =
            await publicationFormRepository.findById(publicationFormId);

        if (!form) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: keywords.publicationForms.errors.notFound,
                resource: "publicationForm",
            });
        }

        const { bindings } = getActiveFormBindings(form.formKey, resolver);
        const boundValues = await computeBoundValues(
            form.answers,
            bindings,
            resolver,
        );
        const enforcedAnswers = mergeBoundValues(
            applyCorrigendumChangeAnswers(
                form.formKey,
                form.correctedNoticeVersionIdentifier,
                applyAppOwnedAnswers(form.formKey, answers),
            ),
            boundValues,
        );

        const updateResult = form.updateAnswers(enforcedAnswers);

        if (!updateResult.isSuccess) {
            return updateResult;
        }

        const persisted = await executeInTransaction(async () => {
            const updated =
                await publicationFormRepository.updateIfUnchanged(form);

            if (!updated) {
                return false;
            }

            await queuedDomainEventDispatcher.dispatchMany(
                updateResult.value.domainEvents,
            );

            return true;
        });

        if (persisted) {
            return success();
        }
    }

    return failure({
        kind: failureKind.state,
        messageKeyword: keywords.publicationForms.errors.notEditable,
    });
}
