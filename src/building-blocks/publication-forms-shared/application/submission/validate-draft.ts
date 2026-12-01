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
import { logger } from "../../../infrastructure/logging";
import type {
    PublicationFormAnswers,
    PublicationFormBindingResolver,
    PublicationFormReadOnlyRelease,
    PublicationFormValidationReport,
} from "../../domain";
import type { PublicationForm } from "../../domain/publication-form";
import { publicationFormRepository } from "../../infrastructure/publication-form-repository";
import {
    collectReadOnlyRelease,
    computeBoundValues,
    getActiveFormBindings,
    mergeBoundValues,
} from "../bindings/form-bindings";
import { getProviderForFormKey } from "../providers/provider-registry";
import { checkSubmittableStatus } from "./submittable-status";

// Prepares the form for submission: validates against the provider and, when
// the report passes, bakes the resolved answers and promotes the form to the
// ReadyToSubmit checkpoint, so a later submit with unchanged answers skips
// revalidation. A failed report makes no writes. The provider validation is
// an external HTTP call and runs outside the write transaction.
export async function validateDraft(
    publicationFormId: string,
    resolver?: PublicationFormBindingResolver,
): Promise<Result<PublicationFormValidationReport>> {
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

    const activeBindings = getActiveFormBindings(form.formKey, resolver);
    const boundValues = await computeBoundValues(
        form.answers,
        activeBindings.bindings,
        resolver,
    );
    const mergedAnswers = mergeBoundValues(form.answers, boundValues);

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

    if (!validationResult.isSuccess || !validationResult.value.passed) {
        return validationResult;
    }

    // The bake may demote a drifted checkpoint back to Draft, but the form is
    // promoted straight back in this same operation, so the transient
    // demotion's status-changed events are deliberately not dispatched.
    const bakeResult = form.updateAnswers(mergedAnswers);

    if (!bakeResult.isSuccess) {
        return bakeResult;
    }

    const promoteResult = form.markReadyToSubmit();

    if (!promoteResult.isSuccess) {
        return promoteResult;
    }

    // The provider validation is a long external call, so the form can change
    // before this write lands (e.g. a submit moving it into Submitting); a
    // stale promote must not overwrite that newer state and is dropped. The
    // checkpoint is only an optimization — the report still stands and the
    // next submit simply revalidates.
    await executeInTransaction(async () => {
        const persisted =
            await publicationFormRepository.updateIfUnchanged(form);

        if (!persisted) {
            return;
        }

        await queuedDomainEventDispatcher.dispatchMany(
            promoteResult.value.domainEvents,
        );
    });

    return validationResult;
}

// Runs the provider validation for answers whose bound values are already
// merged. Shared by the standalone validate flow and the submit flow; makes no
// writes and must stay outside any transaction — the provider call is an
// external HTTP request.
export async function validateAnswersWithProvider(
    form: PublicationForm,
    answers: PublicationFormAnswers,
    readOnlyRelease?: PublicationFormReadOnlyRelease,
): Promise<Result<PublicationFormValidationReport>> {
    const provider = getProviderForFormKey(form.formKey);

    if (!provider) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: keywords.publicationForms.errors.unknownForm,
        });
    }

    try {
        const report = await provider.validate(answers, { readOnlyRelease });

        return success(report);
    } catch (error) {
        logger.error(
            error,
            "Publication form validation against the provider failed.",
            { publicationFormId: form.id, formKey: form.formKey },
        );

        return failure({
            kind: failureKind.state,
            messageKeyword:
                keywords.publicationForms.errors.validationServiceError,
        });
    }
}
