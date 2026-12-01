import "server-only";

import { type Result, success } from "../../../domain/result";
import { executeInTransaction } from "../../../infrastructure/database";
import { queuedDomainEventDispatcher } from "../../../infrastructure/domain-events";
import {
    areAnswersEquivalent,
    type PublicationFormBindingResolver,
} from "../../domain";
import { publicationFormRepository } from "../../infrastructure/publication-form-repository";
import {
    computeBoundValues,
    getActiveFormBindings,
    mergeBoundValues,
} from "./form-bindings";

export async function syncFormBindings(
    publicationFormId: string,
    resolver: PublicationFormBindingResolver,
): Promise<Result> {
    const form = await publicationFormRepository.findById(publicationFormId);

    if (!form) {
        return success();
    }

    const { bindings } = getActiveFormBindings(form.formKey, resolver);

    if (bindings.length === 0) {
        return success();
    }

    const boundValues = await computeBoundValues(
        form.answers,
        bindings,
        resolver,
    );
    const mergedAnswers = mergeBoundValues(form.answers, boundValues);

    if (areAnswersEquivalent(mergedAnswers, form.answers)) {
        return success();
    }

    const updateResult = form.updateAnswers(mergedAnswers);

    // A form that has advanced past editing keeps the answers captured at
    // submission; later source edits must not mutate that frozen record.
    if (!updateResult.isSuccess) {
        return success();
    }

    // The form may have advanced (e.g. into Submitting) between the read and
    // this write; a stale write must not overwrite newer answers or status, so
    // it is dropped — the next sync or the submit-time bind recomputes the
    // bound values from fresh state.
    await executeInTransaction(async () => {
        const persisted =
            await publicationFormRepository.updateIfUnchanged(form);

        if (!persisted) {
            return;
        }

        await queuedDomainEventDispatcher.dispatchMany(
            updateResult.value.domainEvents,
        );
    });

    return success();
}
