import "server-only";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { type Concession, ConcessionStatus } from "../../concession";
import type { ConcessionPublication } from "../domain/concession-publication";
import { ConcessionPublicationStatus } from "../domain/concession-publication-status";
import { awaitsGazetteConfirmation } from "./awaits-gazette-confirmation";

// What every officer answer to a parked notice gates on: the concession is still
// awaiting a publisher, the notice is still the submitted one, and it still
// awaits the officer's answer under the concession's law. Shared because
// confirming, publishing without the issue and withdrawing are the ways out of
// the same state, so a gate that drifted between them would let one of them
// act on a notice another had finished with. A missing concession reads the
// same as one that moved on: either way this notice is no longer awaiting an
// answer.
export function ensureAwaitingPublicationConfirmation(
    concessionPublication: ConcessionPublication,
    concession: Pick<Concession, "status" | "law"> | null,
): Result {
    const isAwaiting =
        concession?.status === ConcessionStatus.PendingPublication &&
        concessionPublication.status ===
            ConcessionPublicationStatus.Submitted &&
        awaitsGazetteConfirmation(concessionPublication, concession.law);

    if (!isAwaiting) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                keywords.concessions.errors.publicationNotAwaitingConfirmation,
        });
    }

    return success();
}
