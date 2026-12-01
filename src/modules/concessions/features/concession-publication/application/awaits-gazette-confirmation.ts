import "server-only";

import type { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";

export interface ConcessionGazetteConfirmationState {
    readonly formKey: string;
    readonly stateGazetteIssueNumber: string | null;
    readonly stateGazetteIssueDeferredAt: Date | null;
}

// Whether a notice is still waiting for an officer to report the Държавен
// вестник issue that carried it: its form is one whose publication an officer
// confirms under the concession's law, and the officer has neither reported an
// issue nor published the notice without one.
//
// Shared because two readers answer it from different shapes — the publish step
// from the publication row, the concessions listing from the amendment's row in
// a paged query it cannot afford to resolve per row. Both still defer to the
// provider for which forms wait at all; this only composes that answer with the
// issue already on the row.
export function awaitsGazetteConfirmation(
    publication: ConcessionGazetteConfirmationState,
    concessionLaw: ConcessionLaw,
): boolean {
    return (
        publication.stateGazetteIssueNumber === null &&
        publication.stateGazetteIssueDeferredAt === null &&
        publicationFormService.awaitsPublicationConfirmation(
            publication.formKey,
            { concessionLaw },
        )
    );
}
