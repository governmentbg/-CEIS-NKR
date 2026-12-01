import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { isLotFormConcessionLaw } from "@/building-blocks/domain/concession-law";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import {
    PublicationFormStatus,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import type { Concession } from "../../../concession";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import { concessionPublicationReadOnlyRepository } from "../../infrastructure/concession-publication-read-only-repository";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";
import { deleteConcessionPublications } from "../delete-concession-publications/delete-concession-publications";

// Gives up an amendment's drafted notice without giving up the amendment. The
// legal ground is recorded on the notice and picks the form it is on, so an
// operator who chose чл. 138 and then concludes the modification is not
// substantial holds a notice on the wrong form; without this the only exit is
// discarding the whole amendment, which destroys its documents, its copied
// documents and every edit.
//
// The notice, its form and the ground go together and nothing else does — they
// are one row, so nothing here has to clear anything: what is left is the
// amendment exactly as it stood before the dialog was answered, free to be
// announced on another form. The choice itself survives in the application log,
// which is where a deleted notice's ground is still readable.
//
// Deletion is refused once the notice leaves Draft: from there it is validated
// or already in the publication pipeline, and a notice the publisher may hold is
// not the register's to discard silently. The amendment itself must still be a
// draft for the same reason. Where the amendment is announced on a set of two
// forms — a Формуляр and a TED notice — the set goes as a whole, and only while
// every form of it is a draft (docs/adr/0023-zk-annex4-exception-concessions.md).
export async function deleteConcessionAmendmentNotice(
    amendment: Concession,
): Promise<Result> {
    const isLotFormConcession = isLotFormConcessionLaw(amendment.law);
    const discardableAmendment = amendment.ensureDiscardableAmendment();
    if (!discardableAmendment.isSuccess) {
        return discardableAmendment;
    }

    const notices = (
        await concessionPublicationReadOnlyRepository.findAllByConcessionId(
            amendment.id,
        )
    ).filter(
        (publication) =>
            publication.kind === ConcessionPublicationKind.AmendmentNotice,
    );
    const [notice] = notices;

    if (!notice) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.publicationForms.errors.notFound,
        });
    }

    // The form's own status rather than the link row's mirrored copy: the mirror
    // trails the form by a queued sync event, and a deletion decided on a stale
    // status is a deletion of a notice already in flight. This read keeps the
    // common rejection cheap; the gate that decides is re-taken under the
    // notices' locks below.
    const draftResult = await ensureAllDraft(
        notices.map((publication) => publication.publicationFormId),
        isLotFormConcession,
    );
    if (!draftResult.isSuccess) {
        return draftResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType: isLotFormConcession
            ? applicationLogOperationType.deleteConcessionLotFormAmendment
            : applicationLogOperationType.deleteConcessionAmendmentNotice,
    });

    // The deletion and its audit entry commit together or not at all. Each notice
    // row's lock is taken and the form status re-read inside the transaction,
    // because the pre-check above holds nothing: a form that left Draft between
    // that read and the delete would otherwise be a validated or submitted
    // notice discarded past its own gate. Nothing here writes to the concession,
    // so the amendment's row is not locked: a create racing this delete can
    // still return the id of a notice this removes, which costs the operator a
    // refresh and nothing else.
    return executeInTransactionForResult(async () => {
        const lockedPublicationFormIds: string[] = [];

        for (const { id } of notices) {
            const lockedNotice =
                await concessionPublicationRepository.findByIdForUpdate(id);
            if (!lockedNotice) {
                return failure({
                    kind: failureKind.notFound,
                    messageKeyword: str.publicationForms.errors.notFound,
                });
            }

            lockedPublicationFormIds.push(lockedNotice.publicationFormId);
        }

        const lockedDraftResult = await ensureAllDraft(
            lockedPublicationFormIds,
            isLotFormConcession,
        );
        if (!lockedDraftResult.isSuccess) {
            return lockedDraftResult;
        }

        await deleteConcessionPublications(amendment.id);

        await writeLog({
            concessionId: discardableAmendment.value.originalConcessionId,
            amendmentId: amendment.id,
            concessionPublicationId: notice.id,
        });

        return success();
    });
}

async function ensureAllDraft(
    publicationFormIds: readonly string[],
    isLotFormConcession: boolean,
): Promise<Result> {
    for (const publicationFormId of publicationFormIds) {
        const outline =
            await publicationFormService.getFormOutline(publicationFormId);
        if (!outline.isSuccess) {
            return outline;
        }

        if (outline.value.status !== PublicationFormStatus.Draft) {
            return failure({
                kind: failureKind.state,
                messageKeyword: isLotFormConcession
                    ? str.concessions.errors.lotFormAmendmentNotDeletable
                    : str.concessions.errors.amendmentNoticeNotDeletable,
            });
        }
    }

    return success();
}
