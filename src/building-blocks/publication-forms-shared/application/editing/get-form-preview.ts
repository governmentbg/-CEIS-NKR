import "server-only";

import { keywords } from "../../../domain/domain-keywords";
import { failure, failureKind, type Result } from "../../../domain/result";
import type {
    PublicationFormBindingResolver,
    PublicationFormVisualModel,
} from "../../domain";
import { getProviderForFormKey } from "../providers/provider-registry";
import { buildVisualModel } from "./build-visual-model";

export async function getFormPreview(
    formKey: string,
    version: string,
    resolver?: PublicationFormBindingResolver,
): Promise<Result<PublicationFormVisualModel>> {
    const provider = getProviderForFormKey(formKey);

    if (!provider) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: keywords.publicationForms.errors.unknownForm,
        });
    }

    return buildVisualModel(
        formKey,
        version,
        {
            formKey,
            providerVersion: version,
            values: {},
            repeatableInstances: {},
        },
        resolver,
    );
}
