import "server-only";

import { ProcedurePublicationKind } from "../domain/procedure-publication-kind";
import { procedurePublicationReadOnlyRepository } from "../infrastructure/procedure-publication-read-only-repository";

interface SubjectLockSubject {
    readonly id: string;
    readonly isAboveEuropeanThreshold: boolean;
    readonly isAmendment: boolean;
}

// Whether a procedure's subject — its type and its construction and services
// sub-types — is read-only. Above the European threshold the subject decides
// which Official Journal notice the procedure opens on, and that form key is
// fixed when the notice draft is created: a subject edited afterwards would
// leave a draft on a form the procedure no longer routes to, and once the
// notice is published the change-notice rule makes the mismatch permanent. So
// the subject locks from the moment an opening notice exists, in any status,
// and is freed only by deleting the draft. An amendment can only be created for
// a procedure whose opening notice is published, so it is locked outright, with
// no query. The threshold needs no lock: it is fixed when the procedure is
// created (docs/adr/0032-zk-light-regime-social-services-notices.md).
export async function isProcedureSubjectLockedByOpeningNotice(
    procedure: SubjectLockSubject,
): Promise<boolean> {
    if (!procedure.isAboveEuropeanThreshold) {
        return false;
    }

    if (procedure.isAmendment) {
        return true;
    }

    const openingNotice =
        await procedurePublicationReadOnlyRepository.findByProcedureIdAndKind(
            procedure.id,
            ProcedurePublicationKind.ConcessionNotice,
        );

    return openingNotice !== null;
}
