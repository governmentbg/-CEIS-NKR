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
import { isPublicationFormEditable } from "@/building-blocks/publication-forms-shared/domain";
import type { ConcessionExecutionInfo } from "../../domain/concession-execution-info";
import { concessionExecutionInfoRepository } from "../../infrastructure/concession-execution-info-repository";

// Gives up an unpublished report together with its form. A published report is
// never deleted — a correction is a new report — and a report in the
// publication pipeline is not the officer's to discard.
//
// The gate reads the form's own status rather than the row's mirrored copy,
// which trails the form by a queued sync event. The cheap pre-check keeps the
// common rejection off the transaction; the gate that decides is re-taken
// under the form's lock, which a concurrent validate or submit waits for,
// because a form that left Draft between the read and the delete would
// otherwise be a validated or submitted report discarded past its own gate.
// The form is locked before the row, the order the worker pass takes them in.
export async function deleteConcessionExecutionInfo(
    executionInfo: ConcessionExecutionInfo,
): Promise<Result> {
    const outline = await publicationFormService.getFormOutline(
        executionInfo.publicationFormId,
    );
    if (!outline.isSuccess) {
        return outline;
    }

    if (!isPublicationFormEditable(outline.value.status)) {
        return notDeletable();
    }

    return executeInTransactionForResult(async () => {
        await publicationFormService.lockForm(executionInfo.publicationFormId);

        const locked =
            await concessionExecutionInfoRepository.findByIdForUpdate(
                executionInfo.id,
            );
        if (!locked) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.concessions.executionInfo.errors.notFound,
            });
        }

        const lockedOutline = await publicationFormService.getFormOutline(
            locked.publicationFormId,
        );
        if (!lockedOutline.isSuccess) {
            return lockedOutline;
        }

        if (!isPublicationFormEditable(lockedOutline.value.status)) {
            return notDeletable();
        }

        await concessionExecutionInfoRepository.deleteById(locked.id);
        await publicationFormService.deleteForm(locked.publicationFormId);

        return success();
    });
}

function notDeletable(): Result {
    return failure({
        kind: failureKind.state,
        messageKeyword: str.concessions.executionInfo.errors.alreadyPublished,
    });
}
