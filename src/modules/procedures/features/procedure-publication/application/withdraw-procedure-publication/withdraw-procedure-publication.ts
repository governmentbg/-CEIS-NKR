import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import { type Procedure, returnProcedureToDraft } from "../../../procedure";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";
import { ensureAwaitingPublicationConfirmation } from "../ensure-awaiting-publication-confirmation";

export interface WithdrawProcedurePublicationCommand {
    readonly procedurePublicationId: string;
    readonly procedure: Procedure;
}

// The other way out for a notice awaiting an officer's confirmation. It exists
// because nothing else can free the procedure: a Bulgarian notice has no
// counterparty that could refuse it, so the failed-attempt handler can never
// fire, and a procedure submitted with wrong data would otherwise sit in
// PendingPublication — uneditable, with no bound on the wait — forever.
//
// The form reopens and the procedure returns to Draft in one transaction, so the
// two can never disagree about whether a publication is in flight. The
// withdrawal marks its own event, which is what stops
// PublicationFormFailedReturnProcedureToDraft from racing the same write off the
// identical Submitted -> ReadyToSubmit transition a stopped notice takes.
export async function withdrawProcedurePublication({
    procedurePublicationId,
    procedure,
}: WithdrawProcedurePublicationCommand): Promise<Result> {
    return executeInTransactionForResult(async () => {
        // The notice is read under its row lock, which serializes this against a
        // concurrent confirmation of the same notice: gating on an entity read
        // before the transaction opened would let a withdrawal and a confirmation
        // both pass and each act on what the other had already finished with. The
        // procedure is deliberately not re-read here — getProcedure is
        // request-cached, so it would hand back the very value the action
        // authorized on; returnProcedureToDraft reads it uncached and is what
        // refuses a procedure that has moved on.
        const lockedPublication =
            await procedurePublicationRepository.findByIdForUpdate(
                procedurePublicationId,
            );
        if (!lockedPublication) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
        }

        const gateResult = ensureAwaitingPublicationConfirmation(
            lockedPublication,
            procedure.status,
        );
        if (!gateResult.isSuccess) {
            return gateResult;
        }

        const withdrawResult = await publicationFormService.withdrawPublication(
            lockedPublication.publicationFormId,
        );
        if (!withdrawResult.isSuccess) {
            return withdrawResult;
        }

        // A failure here rolls the reopened form back with it, so the notice can
        // never be left editable while its procedure is already open for
        // applications or still reads as awaiting a publisher — the states that
        // have no way out.
        const returnResult = await returnProcedureToDraft(
            lockedPublication.procedureId,
        );
        if (!returnResult.isSuccess) {
            return returnResult;
        }

        return success();
    });
}
