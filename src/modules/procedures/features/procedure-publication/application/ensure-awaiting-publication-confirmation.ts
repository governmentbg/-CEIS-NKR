import "server-only";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { ProcedureStatus } from "../../procedure";
import type { ProcedurePublication } from "../domain/procedure-publication";
import { ProcedurePublicationStatus } from "../domain/procedure-publication-status";
import { awaitsGazetteConfirmation } from "./awaits-gazette-confirmation";

// What every officer answer to a parked notice gates on: the procedure is still
// awaiting a publisher, the notice is still the submitted one, and it still
// awaits the officer's answer. Shared because confirming, publishing without the
// issue and withdrawing are the ways out of the same state, so a gate that
// drifted between them would let one of them act on a notice another had
// finished with. A missing procedure reads the same as one that moved on:
// either way this notice is no longer awaiting an answer.
export function ensureAwaitingPublicationConfirmation(
    procedurePublication: ProcedurePublication,
    procedureStatus: ProcedureStatus | null,
): Result {
    const isAwaiting =
        procedureStatus === ProcedureStatus.PendingPublication &&
        procedurePublication.status === ProcedurePublicationStatus.Submitted &&
        awaitsGazetteConfirmation(procedurePublication);

    if (!isAwaiting) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                keywords.procedures.errors.publicationNotAwaitingConfirmation,
        });
    }

    return success();
}
