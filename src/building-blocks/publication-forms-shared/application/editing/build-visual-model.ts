import "server-only";

import { type Result, success } from "../../../domain/result";
import {
    type PublicationFormAnswers,
    type PublicationFormBindingResolver,
    type PublicationFormVisualModel,
    releaseReadOnly,
} from "../../domain";
import {
    applyReadOnlyOverlay,
    collectBoundFieldSources,
    collectReadOnlyNodeKeys,
    collectReadOnlyRelease,
    collectSectionLockingBindings,
    computeBoundValues,
    getActiveFormBindings,
    mergeBoundValues,
} from "../bindings/form-bindings";
import { getFormPageLayout } from "../catalog/get-form-page-layout";
import { getFormSchema } from "../catalog/get-form-schema";

export async function buildVisualModel(
    formKey: string,
    version: string,
    storedAnswers: PublicationFormAnswers,
    resolver?: PublicationFormBindingResolver,
): Promise<Result<PublicationFormVisualModel>> {
    const activeBindings = getActiveFormBindings(formKey, resolver);
    const { bindings, readOnlyNodeIds } = activeBindings;
    const [schema, boundValues] = await Promise.all([
        getFormSchema(formKey, version),
        computeBoundValues(storedAnswers, bindings, resolver),
    ]);

    const pageLayoutResult = getFormPageLayout(schema);

    if (!pageLayoutResult.isSuccess) {
        return pageLayoutResult;
    }

    return success({
        schema: applyReadOnlyOverlay(
            releaseReadOnly(
                schema,
                collectReadOnlyRelease(
                    formKey,
                    activeBindings,
                    boundValues,
                    resolver,
                ),
            ),
            collectSectionLockingBindings(bindings, boundValues, resolver),
            readOnlyNodeIds,
        ),
        pageLayout: pageLayoutResult.value,
        answers: mergeBoundValues(storedAnswers, boundValues),
        readOnlyNodeKeys: collectReadOnlyNodeKeys(formKey, boundValues),
        boundFieldSources: collectBoundFieldSources(
            formKey,
            boundValues,
            resolver,
        ),
    });
}
