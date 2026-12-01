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

export interface PublishConcessionWithoutStateGazetteIssueCommand {
    readonly concessionPublication: ConcessionPublication;
    readonly concession: Concession;
}

export async function publishConcessionWithoutStateGazetteIssue({
    concessionPublication,
    concession,
}: PublishConcessionWithoutStateGazetteIssueCommand): Promise<Result> {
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
            applicationLogOperationType.publishConcessionWithoutGazetteIssue,
    });

    // Locked and re-gated for the same reason the confirmation is: a concurrent
    // confirmation or withdrawal of the same notice must not both pass.
    return executeInTransactionForResult(async () => {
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

        // One moment for both, so the Management card dates the publication
        // exactly as the register does.
        const publishedAt = new Date();
        const deferResult =
            lockedPublication.deferStateGazetteIssue(publishedAt);
        if (!deferResult.isSuccess) {
            return deferResult;
        }

        await concessionPublicationRepository.stampStateGazetteIssueDeferral(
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
            concessionId: concession.id,
            concessionPublicationId: lockedPublication.id,
        });

        return success();
    });
}
