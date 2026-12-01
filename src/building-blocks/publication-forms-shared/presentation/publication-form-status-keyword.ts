import { type Keyword, str } from "../../application/localization";
import { PublicationFormStatus } from "../domain/publication-form-status";

const statusKeywords: Readonly<Record<PublicationFormStatus, Keyword>> = {
    [PublicationFormStatus.Draft]: str.publicationForms.statuses.draft,
    [PublicationFormStatus.ReadyToSubmit]:
        str.publicationForms.statuses.readyToSubmit,
    [PublicationFormStatus.Submitting]:
        str.publicationForms.statuses.submitting,
    [PublicationFormStatus.Submitted]: str.publicationForms.statuses.submitted,
    [PublicationFormStatus.Published]: str.publicationForms.statuses.published,
    [PublicationFormStatus.PublicationFailed]:
        str.publicationForms.statuses.publicationFailed,
};

// An internal-only form is never published anywhere, so its terminal status
// reads as finalized instead; every other status keeps the shared label, since
// the transient states describe the pipeline honestly for both families
// (docs/adr/0014-zpb-zv-concession-lot-forms.md). The one exception is
// Submitted: an internal-only form rests there only while it is held for a TED
// companion, so it says what it is waiting for
// (docs/adr/0023-zk-annex4-exception-concessions.md).
export function publicationFormStatusKeyword(
    status: PublicationFormStatus,
    options?: { readonly isInternalOnly?: boolean },
): Keyword {
    if (options?.isInternalOnly && status === PublicationFormStatus.Published) {
        return str.publicationForms.statuses.finalized;
    }

    if (options?.isInternalOnly && status === PublicationFormStatus.Submitted) {
        return str.publicationForms.statuses.awaitingTedPublication;
    }

    return statusKeywords[status];
}
