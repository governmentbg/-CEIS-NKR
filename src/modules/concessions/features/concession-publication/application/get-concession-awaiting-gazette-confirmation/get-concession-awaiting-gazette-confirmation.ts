import "server-only";

import { cache } from "react";

// Imported past the feature barrel: the concession feature's amendment view
// reads this, so routing these through its index would close a cycle.
import type { Concession } from "../../../concession/domain/concession";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { ConcessionPublicationStatus } from "../../domain/concession-publication-status";
import { concessionPublicationReadOnlyRepository } from "../../infrastructure/concession-publication-read-only-repository";
import { awaitsGazetteConfirmation } from "../awaits-gazette-confirmation";

export interface ConcessionAwaitingGazetteConfirmation {
    readonly concessionPublicationId: string;
    // Confirming and withdrawing both act on the notice as handed to the
    // provider, which the worker records a moment after the publish. Until it
    // has, the step is still the officer's but there is nothing yet to act on.
    readonly isSubmitted: boolean;
}

// The one situation in which the officer, not a publisher, owes the next step:
// a notice nobody will ever report on — a below-threshold ЗК award notice, or a
// ЗК amendment's national notice — is parked until the officer records the
// Държавен вестник issue that carried it. The publish step page offers the panel
// that collects it and the step navigation marks the step in progress, and both
// read this so they cannot drift apart.
//
// Decided from the concession's own status and the notice's form key, both
// written synchronously and neither able to lag: the status is stamped in the
// publish transaction, and the form key is fixed when the link is created. Every
// status on the notice itself — the form's and the link's mirror alike — is
// written by a queued handler, so keying on one would show the wrong step for as
// long as the worker took.
//
// Once the issue is recorded the officer has done their part, and what remains —
// publishing the notice and opening or applying back the concession — is the
// queued handler's. Reporting the notice as still awaiting there would invite a
// second confirmation of a notice already confirmed.
export const getConcessionAwaitingGazetteConfirmation = cache(
    async (
        concession: Concession,
    ): Promise<ConcessionAwaitingGazetteConfirmation | null> => {
        if (concession.status !== ConcessionStatus.PendingPublication) {
            return null;
        }

        const notice = concession.isAmendment
            ? await concessionPublicationReadOnlyRepository.findAmendmentNoticeByConcessionId(
                  concession.id,
              )
            : await concessionPublicationReadOnlyRepository.findAwardNoticeByConcessionId(
                  concession.id,
              );

        if (!notice || !awaitsGazetteConfirmation(notice, concession.law)) {
            return null;
        }

        return {
            concessionPublicationId: notice.id,
            isSubmitted:
                notice.status === ConcessionPublicationStatus.Submitted,
        };
    },
);
