import "server-only";

import { cache } from "react";

// Imported past the feature barrel: it re-exports the amendment view, which
// reads this file, so routing these through it would close a cycle.
import type { Procedure } from "../../../procedure/domain/procedure";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { ProcedurePublicationStatus } from "../../domain/procedure-publication-status";
import { procedurePublicationReadOnlyRepository } from "../../infrastructure/procedure-publication-read-only-repository";
import { awaitsGazetteConfirmation } from "../awaits-gazette-confirmation";

export interface ProcedureAwaitingGazetteConfirmation {
    readonly procedurePublicationId: string;
    // Confirming and withdrawing both act on the notice as handed to the
    // provider, which the worker records a moment after the publish. Until it
    // has, the step is still the officer's but there is nothing yet to act on.
    readonly isSubmitted: boolean;
}

// The one situation in which the officer, not a publisher, owes the next step:
// a below-threshold publication nobody will ever report on is parked until the
// officer records the Държавен вестник issue that carried it. The publish step
// page offers the panel that collects it and the step navigation marks the step
// in progress, and both read this so they cannot drift apart.
//
// An amendment is asked about its corrigendum and an original about its opening
// notice, which is the whole of the difference between them: a correction of the
// national notice is announced in the Gazette exactly as the notice was, so it
// waits for an issue of its own (docs/adr/0022-procedure-amendment-gazette-
// publication.md). Which publications actually wait is the provider's answer,
// not this read's.
//
// Decided from the procedure's own status and the publication's form key, both
// written synchronously and neither able to lag: the status is stamped in the
// publish transaction, and the form key is fixed when the link is created. Every
// status on the notice itself — the form's and the link's mirror alike — is
// written by a queued handler, so keying on one would show the wrong step for as
// long as the worker took.
//
// Once the issue is recorded the officer has done their part, and what remains —
// publishing the notice and opening the procedure for offers — is the queued
// handler's. Reporting the notice as still awaiting there would invite a second
// confirmation of a notice already confirmed.
export const getProcedureAwaitingGazetteConfirmation = cache(
    async (
        procedure: Procedure,
    ): Promise<ProcedureAwaitingGazetteConfirmation | null> => {
        if (procedure.status !== ProcedureStatus.PendingPublication) {
            return null;
        }

        const notice =
            await procedurePublicationReadOnlyRepository.findGazetteStateByProcedureIdAndKind(
                procedure.id,
                procedure.isAmendment
                    ? ProcedurePublicationKind.Corrigendum
                    : ProcedurePublicationKind.ConcessionNotice,
            );

        if (!notice || !awaitsGazetteConfirmation(notice)) {
            return null;
        }

        return {
            procedurePublicationId: notice.id,
            isSubmitted: notice.status === ProcedurePublicationStatus.Submitted,
        };
    },
);
