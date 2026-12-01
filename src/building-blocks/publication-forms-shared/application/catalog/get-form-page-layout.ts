import "server-only";

import { keywords } from "../../../domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "../../../domain/result";
import {
    type PublicationFormPageLayout,
    type PublicationFormSchema,
    validatePageLayout,
} from "../../domain";
import { getProviderForFormKey } from "../providers/provider-registry";

export function getFormPageLayout(
    schema: PublicationFormSchema,
): Result<PublicationFormPageLayout> {
    const provider = getProviderForFormKey(schema.formKey);
    const layout =
        provider?.getPageLayout?.(schema.formKey, schema.providerVersion) ??
        deriveDefaultLayout(schema);
    const errors = validatePageLayout(schema, layout);

    if (errors.length > 0) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: keywords.publicationForms.errors.invalid,
            resource: schema.formKey,
        });
    }

    return success(layout);
}

function deriveDefaultLayout(
    schema: PublicationFormSchema,
): PublicationFormPageLayout {
    return {
        formKey: schema.formKey,
        pages: schema.sections.map((section) => ({
            id: `page-${section.id}`,
            sectionId: section.id,
        })),
    };
}
