import { keywords } from "../../domain/domain-keywords";
import { isInternalOnlyPublicationFormKey } from "./internal-only-form-keys";

// An internal-only form is a Формуляр that is never announced, so its export
// errors must not call it a notice or name TED.
export function publicationFormExportErrorKeywords(formKey: string) {
    return isInternalOnlyPublicationFormKey(formKey)
        ? keywords.publicationForms.errors.internalOnly
        : keywords.publicationForms.errors;
}
