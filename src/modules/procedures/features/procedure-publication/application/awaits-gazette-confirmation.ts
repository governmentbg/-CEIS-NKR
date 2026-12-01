import "server-only";

import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import { ProcedurePublicationKind } from "../domain/procedure-publication-kind";

export interface GazetteConfirmationState {
    readonly formKey: string;
    readonly kind: ProcedurePublicationKind;
    readonly stateGazetteIssueNumber: string | null;
    readonly stateGazetteIssueDeferredAt: Date | null;
}

// Whether a publication is still waiting for an officer to report the Държавен
// вестник issue that carried it: its form is one whose publication an officer
// confirms, and the officer has neither reported an issue nor published the
// notice without one.
//
// Shared because two readers answer it from different shapes — the publish step
// from the publication row, the procedures listing from the amendment's row in
// a paged query it cannot afford to resolve per row. Stating the rule twice is
// how the listing keeps offering a draft the workspace has already moved past
// (docs/adr/0022-procedure-amendment-gazette-publication.md). Both still defer
// to the provider for which forms wait at all; this only composes that answer
// with the issue already on the row.
export function awaitsGazetteConfirmation(
    publication: GazetteConfirmationState,
): boolean {
    return (
        publication.stateGazetteIssueNumber === null &&
        publication.stateGazetteIssueDeferredAt === null &&
        publicationFormService.awaitsPublicationConfirmation(
            publication.formKey,
            {
                isCorrigendum:
                    publication.kind === ProcedurePublicationKind.Corrigendum,
            },
        )
    );
}
