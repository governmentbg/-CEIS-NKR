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

export interface PublishProcedureWithoutStateGazetteIssueCommand {
    readonly procedurePublicationId: string;
    readonly procedure: Procedure;
}

export async function publishProcedureWithoutStateGazetteIssue({
    procedurePublicationId,
    procedure,
}: PublishProcedureWithoutStateGazetteIssueCommand): Promise<Result> {
    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType:
            applicationLogOperationType.publishProcedureWithoutGazetteIssue,
    });

    // Locked and gated for the same reason the confirmation is: a concurrent
    // confirmation or withdrawal of the same notice must not both pass.
    return executeInTransactionForResult(async () => {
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

        // One moment for both, so the Management card dates the publication
        // exactly as the register does.
        const publishedAt = new Date();
        const deferResult =
            lockedPublication.deferStateGazetteIssue(publishedAt);
        if (!deferResult.isSuccess) {
            return deferResult;
        }

        await procedurePublicationRepository.stampStateGazetteIssueDeferral(
            lockedPublication,
        );

        const confirmResult = await publicationFormService.confirmPublication(
            lockedPublication.publicationFormId,
            { publishedAt },
        );
        if (!confirmResult.isSuccess) {
            return confirmResult;
        }

        await writeLog({
            procedureId: procedure.id,
            procedurePublicationId,
        });

        return success();
    });
}
