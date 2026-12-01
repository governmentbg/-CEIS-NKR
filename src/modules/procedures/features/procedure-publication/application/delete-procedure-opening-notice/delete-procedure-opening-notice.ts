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
import {
    PublicationFormStatus,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import type { Procedure } from "../../../procedure";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import {
    type ProcedurePublicationListRow,
    procedurePublicationReadOnlyRepository,
} from "../../infrastructure/procedure-publication-read-only-repository";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";
import { deleteProcedurePublications } from "../discard-procedure-publications/discard-procedure-publications";

// The statuses a notice can be given up in: nothing in either has reached TED
// or the Държавен вестник.
const deletableFormStatuses: ReadonlySet<PublicationFormStatus> = new Set([
    PublicationFormStatus.Draft,
    PublicationFormStatus.ReadyToSubmit,
]);

// Gives up a procedure's drafted opening notice. The form key is decided when
// the notice is created, and the subject is locked from that moment, so an
// officer who created the draft before finishing the basic data — or chose the
// wrong form for a mixed subject — has this as the way back: the link row and
// the form go together, which frees both the subject and the choice. The
// author-entered answers go with them; the bound ones are re-filled on the next
// create (docs/adr/0032-zk-light-regime-social-services-notices.md).
//
// It is not restricted to the Official Journal keys: a national notice draft is
// just as deletable, and restricting it would add a branch with no purpose. An
// amendment owns no opening notice — the original's is published — so it is
// refused like any notice past the point of no return.
export async function deleteProcedureOpeningNotice(
    procedure: Procedure,
): Promise<Result> {
    if (procedure.isAmendment) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.openingNoticeNotDeletable,
        });
    }

    const notice = await findOpeningNotice(procedure.id);

    if (!notice) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.publicationForms.errors.notFound,
        });
    }

    // The form's own status rather than the link row's mirrored copy: the
    // mirror trails the form by a queued sync event, and a deletion decided on
    // a stale status is a deletion of a notice already in flight. This read
    // keeps the common rejection cheap; the gate that decides is re-taken under
    // the notice's lock below.
    const deletableResult = await ensureDeletable(notice.publicationFormId);
    if (!deletableResult.isSuccess) {
        return deletableResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: applicationLogOperationType.deleteProcedureOpeningNotice,
    });

    // The deletion and its audit entry commit together or not at all. The link
    // row's lock is taken and the form status re-read inside the transaction,
    // because the pre-check above holds nothing: a form submitted between that
    // read and the delete would otherwise be a notice discarded past its own
    // gate.
    return executeInTransactionForResult(async () => {
        const lockedNotice =
            await procedurePublicationRepository.findByIdForUpdate(notice.id);
        if (!lockedNotice) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.publicationForms.errors.notFound,
            });
        }

        const lockedDeletableResult = await ensureDeletable(
            lockedNotice.publicationFormId,
        );
        if (!lockedDeletableResult.isSuccess) {
            return lockedDeletableResult;
        }

        await deleteProcedurePublications([notice]);

        await writeLog({
            procedureId: procedure.id,
            procedurePublicationId: notice.id,
            formKey: notice.formKey,
        });

        return success();
    });
}

async function findOpeningNotice(
    procedureId: string,
): Promise<ProcedurePublicationListRow | undefined> {
    const publications =
        await procedurePublicationReadOnlyRepository.findAllByProcedureId(
            procedureId,
        );

    return publications.find(
        (publication) =>
            publication.kind === ProcedurePublicationKind.ConcessionNotice,
    );
}

async function ensureDeletable(publicationFormId: string): Promise<Result> {
    const outline =
        await publicationFormService.getFormOutline(publicationFormId);
    if (!outline.isSuccess) {
        return outline;
    }

    if (!deletableFormStatuses.has(outline.value.status)) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.openingNoticeNotDeletable,
        });
    }

    return success();
}
