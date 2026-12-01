import "server-only";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import type { Concession } from "../../../concession";
import type { ConcessionPublication } from "../../domain/concession-publication";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";
import { ensureAwaitingPublicationConfirmation } from "../ensure-awaiting-publication-confirmation";

export interface ConfirmConcessionGazettePublicationCommand {
    readonly concessionPublication: ConcessionPublication;
    readonly concession: Concession;
    readonly stateGazetteIssueNumber: string;
    readonly stateGazetteIssueDate: Date | null;
}

// Step two of publishing a below-threshold ЗК concession, or a ЗК amendment on
// the national form: the officer reports the Държавен вестник issue that carried
// the notice, and that report is what publishes it — and, for an amendment, what
// applies it back. No sweep can do this — the Gazette tells the registry nothing —
// so the officer occupies exactly the place TED's confirmation occupies on the
// above-threshold branch.
//
// The publish checklist is deliberately not re-run here. It ran at step one,
// after which the concession is PendingPublication and the notice is locked, so
// nothing it covers can have changed. What is gated instead is that this
// concession is still awaiting a confirmation at all, which is what makes a
// second confirmation of the same notice a failure rather than a duplicate
// publication.
export async function confirmConcessionGazettePublication({
    concessionPublication,
    concession,
    stateGazetteIssueNumber,
    stateGazetteIssueDate,
}: ConfirmConcessionGazettePublicationCommand): Promise<Result> {
    const gateResult = ensureAwaitingPublicationConfirmation(
        concessionPublication,
        concession,
    );
    if (!gateResult.isSuccess) {
        return gateResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType:
            applicationLogOperationType.confirmConcessionGazettePublication,
    });

    // The issue is stamped in the same transaction that publishes the notice, so
    // a concession can never reach Open carrying no record of the issue that
    // announced it — and neither can the reverse: a failure anywhere below rolls
    // the stamp back rather than leaving the row claiming an issue no publication
    // ever confirmed. Opening the concession is the published event's work, as it
    // is on every other branch.
    return executeInTransactionForResult(async () => {
        // Re-read the notice under its row lock, which serializes this against a
        // concurrent confirmation or withdrawal of the same notice: the entity the
        // authorization check handed over was read before the transaction opened,
        // so gating on that alone would let two confirmations both pass and the
        // second stamp an already-published notice. The concession is deliberately
        // not re-read here — getConcession is request-cached, so it would hand
        // back the very value already gated on; confirmPublication reads the form
        // and its attempt uncached and is what refuses one that has moved on.
        const lockedPublication =
            await concessionPublicationRepository.findByIdForUpdate(
                concessionPublication.id,
            );
        if (!lockedPublication) {
            return ensureAwaitingPublicationConfirmation(
                concessionPublication,
                null,
            );
        }

        const lockedGateResult = ensureAwaitingPublicationConfirmation(
            lockedPublication,
            concession,
        );
        if (!lockedGateResult.isSuccess) {
            return lockedGateResult;
        }

        const recordResult = lockedPublication.recordStateGazetteIssue({
            stateGazetteIssueNumber,
            stateGazetteIssueDate,
        });
        if (!recordResult.isSuccess) {
            return recordResult;
        }

        await concessionPublicationRepository.stampStateGazetteIssue(
            lockedPublication,
        );

        const confirmResult = await publicationFormService.confirmPublication(
            lockedPublication.publicationFormId,
        );
        if (!confirmResult.isSuccess) {
            return confirmResult;
        }

        await writeLog({
            concessionId: concession.id,
            concessionPublicationId: lockedPublication.id,
            stateGazetteIssueNumber: lockedPublication.stateGazetteIssueNumber,
        });

        return success();
    });
}
