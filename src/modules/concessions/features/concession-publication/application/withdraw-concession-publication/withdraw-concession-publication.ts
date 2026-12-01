import "server-only";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import { type Concession, returnConcessionToDraft } from "../../../concession";
import type { ConcessionPublication } from "../../domain/concession-publication";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";
import { ensureAwaitingPublicationConfirmation } from "../ensure-awaiting-publication-confirmation";

export interface WithdrawConcessionPublicationCommand {
    readonly concessionPublication: ConcessionPublication;
    readonly concession: Concession;
}

// The other way out for a notice awaiting an officer's confirmation. It exists
// because nothing else can free the concession: a Bulgarian notice has no
// counterparty that could refuse it, so the failed-attempt handler can never
// fire, and a concession submitted with wrong data would otherwise sit in
// PendingPublication — uneditable, with no bound on the wait — forever.
//
// The form reopens and the concession returns to Draft in one transaction, so
// the two can never disagree about whether a publication is in flight. The
// withdrawal marks its own event, which is what stops
// PublicationFormFailedReturnConcessionToDraft from racing the same write off
// the identical Submitted -> ReadyToSubmit transition a stopped notice takes.
export async function withdrawConcessionPublication({
    concessionPublication,
    concession,
}: WithdrawConcessionPublicationCommand): Promise<Result> {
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
            applicationLogOperationType.withdrawConcessionPublication,
    });

    return executeInTransactionForResult(async () => {
        // Re-read the notice under its row lock, which serializes this against a
        // concurrent confirmation of the same notice: the entity the
        // authorization check handed over was read before the transaction opened,
        // so gating on that alone would let a withdrawal and a confirmation both
        // pass and each act on what the other had already finished with. The
        // concession is deliberately not re-read here — getConcession is
        // request-cached, so it would hand back the very value already gated on;
        // returnConcessionToDraft reads it uncached and is what refuses a
        // concession that has moved on.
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

        const withdrawResult = await publicationFormService.withdrawPublication(
            lockedPublication.publicationFormId,
        );
        if (!withdrawResult.isSuccess) {
            return withdrawResult;
        }

        // A failure here rolls the reopened form back with it, so the notice can
        // never be left editable while its concession is already in force or
        // still reads as awaiting a publisher — the states that have no way out.
        const returnResult = await returnConcessionToDraft(
            lockedPublication.concessionId,
        );
        if (!returnResult.isSuccess) {
            return returnResult;
        }

        await writeLog({
            concessionId: lockedPublication.concessionId,
            concessionPublicationId: lockedPublication.id,
        });

        return success();
    });
}
