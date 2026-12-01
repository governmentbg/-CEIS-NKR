import "server-only";

import { keywords } from "../../../domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "../../../domain/result";
import type {
    PublicationFormBindingResolver,
    PublicationFormVisualModel,
} from "../../domain";
import {
    isPublicationFormEditable,
    type PublicationFormStatus,
} from "../../domain/publication-form-status";
import { publicationFormReadOnlyRepository } from "../../infrastructure/publication-form-read-only-repository";
import { buildVisualModel } from "./build-visual-model";

export interface PublicationFormForEditing {
    readonly model: PublicationFormVisualModel;
    readonly status: PublicationFormStatus;
}

export async function getFormForEditing(
    publicationFormId: string,
    resolver?: PublicationFormBindingResolver,
): Promise<Result<PublicationFormForEditing>> {
    const view =
        await publicationFormReadOnlyRepository.findById(publicationFormId);

    if (!view || view.isMigrated) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: keywords.publicationForms.errors.notFound,
            resource: "publicationForm",
        });
    }

    // A form that left editing shows the answers it was submitted with: the
    // record it binds from may have changed since, and the same guard keeps
    // the PDF preview on the stored answers (`resolveLiveFormAnswers`).
    const modelResult = await buildVisualModel(
        view.formKey,
        view.providerVersion,
        view.answers,
        isPublicationFormEditable(view.status) ? resolver : undefined,
    );

    if (!modelResult.isSuccess) {
        return modelResult;
    }

    return success({ model: modelResult.value, status: view.status });
}
