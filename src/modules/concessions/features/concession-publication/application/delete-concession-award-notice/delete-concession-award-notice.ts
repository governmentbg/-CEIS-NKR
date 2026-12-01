import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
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
import {
    type ConcessionPublicationListRow,
    concessionPublicationReadOnlyRepository,
} from "../../infrastructure/concession-publication-read-only-repository";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";

// The statuses a notice can be given up in: nothing in either has reached a
// publisher or the Държавен вестник.
const deletableFormStatuses: ReadonlySet<PublicationFormStatus> = new Set([
    PublicationFormStatus.Draft,
    PublicationFormStatus.ReadyToSubmit,
]);

// Gives up a concession's drafted award notice — every publication of the award
// set, so a Формуляр under Приложение № 4 and the TED notice beside it go
// together. The set's form keys are decided when it is minted: above the
// threshold the regime the concession is announced under, chosen in a dialog
// for a mixed subject, lives in the key alone, and the Annex 4 subject locks
// while the set exists. This is the way back out of a wrong choice in the
// dialog, and out of a subject the officer wants to change, for a
// procedure-born concession just as for one under Приложение № 4
// (docs/adr/0032-zk-light-regime-social-services-notices.md).
//
// Deletion is refused once any form of the set has left ReadyToSubmit: from
// there it is in the publication pipeline, and a notice the publisher may hold
// is not the register's to discard silently. An amendment owns no award notice
// — the original's is published — so it is refused the same way, and so is a
// special-law concession, whose single Формуляр fixes no regime and locks no
// subject.
export async function deleteConcessionAwardNotice(
    concession: Concession,
): Promise<Result> {
    if (concession.isAmendment || concession.law !== ConcessionLaw.Zk) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.concessions.errors.awardNoticeNotDeletable,
        });
    }

    const notices = await findAwardNotices(concession.id);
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
    const deletableResult = await ensureAllDeletable(
        notices.map((publication) => publication.publicationFormId),
    );
    if (!deletableResult.isSuccess) {
        return deletableResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType: applicationLogOperationType.deleteConcessionAwardNotice,
    });

    // The deletion and its audit entry commit together or not at all. Each notice
    // row's lock is taken and the form status re-read inside the transaction,
    // because the pre-check above holds nothing: a form that left ReadyToSubmit
    // between that read and the delete would otherwise be a submitted notice
    // discarded past its own gate.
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

        const lockedDeletableResult = await ensureAllDeletable(
            lockedPublicationFormIds,
        );
        if (!lockedDeletableResult.isSuccess) {
            return lockedDeletableResult;
        }

        for (const publication of notices) {
            await publicationFormService.deleteForm(
                publication.publicationFormId,
            );
            await concessionPublicationRepository.deleteById(publication.id);
        }

        await writeLog({
            concessionId: concession.id,
            concessionPublicationIds: notices.map(
                (publication) => publication.id,
            ),
            formKeys: notices.map((publication) => publication.formKey),
        });

        return success();
    });
}

async function findAwardNotices(
    concessionId: string,
): Promise<ConcessionPublicationListRow[]> {
    const publications =
        await concessionPublicationReadOnlyRepository.findAllByConcessionId(
            concessionId,
        );

    return publications.filter(
        (publication) =>
            publication.kind === ConcessionPublicationKind.AwardNotice,
    );
}

async function ensureAllDeletable(
    publicationFormIds: readonly string[],
): Promise<Result> {
    const outlines = await Promise.all(
        publicationFormIds.map((publicationFormId) =>
            publicationFormService.getFormOutline(publicationFormId),
        ),
    );

    for (const outline of outlines) {
        if (!outline.isSuccess) {
            return outline;
        }

        if (!deletableFormStatuses.has(outline.value.status)) {
            return failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.awardNoticeNotDeletable,
            });
        }
    }

    return success();
}
