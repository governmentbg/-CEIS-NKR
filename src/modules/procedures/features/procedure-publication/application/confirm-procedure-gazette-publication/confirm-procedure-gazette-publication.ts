import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import type { Procedure } from "../../../procedure";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";
import { ensureAwaitingPublicationConfirmation } from "../ensure-awaiting-publication-confirmation";

export interface ConfirmProcedureGazettePublicationCommand {
    readonly procedurePublicationId: string;
    readonly procedure: Procedure;
    readonly stateGazetteIssueNumber: string;
    readonly stateGazetteIssueDate: Date | null;
}

// Step two of publishing a below-threshold procedure: the officer reports the
// Държавен вестник issue that carried the opening notice, and that report is
// what publishes it. No sweep can do this — the Gazette tells the registry
// nothing — so the officer occupies exactly the place TED's confirmation
// occupies on the above-threshold branch.
//
// The publish checklist is deliberately not re-run here. It ran at step one,
// after which the procedure is PendingPublication and the notice is locked, so
// nothing it covers can have changed. What is gated instead is that this
// procedure is still awaiting a confirmation at all, which is what makes a
// second confirmation of the same notice a failure rather than a duplicate
// publication.
export async function confirmProcedureGazettePublication({
    procedurePublicationId,
    procedure,
    stateGazetteIssueNumber,
    stateGazetteIssueDate,
}: ConfirmProcedureGazettePublicationCommand): Promise<Result> {
    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType:
            applicationLogOperationType.confirmProcedureGazettePublication,
    });

    // The issue is stamped in the same transaction that publishes the notice, so
    // a procedure can never reach open submission carrying no record of the issue
    // that announced it — and neither can the reverse: a failure anywhere below
    // rolls the stamp back rather than leaving the row claiming an issue no
    // publication ever confirmed. Opening the procedure for applications is the
    // published event's work, as it is on every other branch.
    return executeInTransactionForResult(async () => {
        // The notice is read under its row lock, which serializes this against a
        // concurrent confirmation or withdrawal of the same notice: gating on an
        // entity read before the transaction opened would let two confirmations
        // both pass and the second stamp an already-published notice. The
        // procedure is deliberately not re-read here — getProcedure is
        // request-cached, so it would hand back the very value the action
        // authorized on; confirmPublication reads the form and its attempt
        // uncached and is what refuses one that has moved on.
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

        const recordResult = lockedPublication.recordStateGazetteIssue({
            stateGazetteIssueNumber,
            stateGazetteIssueDate,
        });
        if (!recordResult.isSuccess) {
            return recordResult;
        }

        await procedurePublicationRepository.stampStateGazetteIssue(
            lockedPublication,
        );

        const confirmResult = await publicationFormService.confirmPublication(
            lockedPublication.publicationFormId,
        );
        if (!confirmResult.isSuccess) {
            return confirmResult;
        }

        await writeLog({
            procedureId: procedure.id,
            procedurePublicationId,
            stateGazetteIssueNumber: lockedPublication.stateGazetteIssueNumber,
        });

        return success();
    });
}
