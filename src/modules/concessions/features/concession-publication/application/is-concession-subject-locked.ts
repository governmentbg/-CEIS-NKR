import "server-only";

import { concessionPublicationReadOnlyRepository } from "../infrastructure/concession-publication-read-only-repository";

interface SubjectLockSubject {
    readonly id: string;
    readonly isAnnex4Exception: boolean;
    readonly isAboveEuropeanThreshold: boolean | null;
    readonly isAmendment: boolean;
}

// Whether a concession's chosen subject — its type and its sub-types — is
// read-only. A concession under Приложение № 4 above the European threshold
// mints its TED award notice on the form its subject routes to, standard or
// light regime, and that form key is fixed when the set is minted: a subject
// edited afterwards would leave a notice on a form the concession no longer
// routes to. So the subject locks from the moment an award notice exists, in
// any status, and is freed only by deleting the set. Below the threshold the
// set is the Формуляр alone whatever the subject, and a procedure-born
// concession cannot change the subject it was handed at all, so neither needs
// this. An amendment of such a concession is always locked
// (docs/adr/0032-zk-light-regime-social-services-notices.md).
export async function isConcessionSubjectLockedByAwardNotice(
    concession: SubjectLockSubject,
): Promise<boolean> {
    if (
        !concession.isAnnex4Exception ||
        concession.isAboveEuropeanThreshold !== true
    ) {
        return false;
    }

    // An amendment owns no award notice of its own, yet apply-back copies its
    // sub-types onto the original, whose award notice is published: a changed
    // subject would leave that notice on a regime the original no longer routes
    // to. It is locked outright, as a procedure amendment is.
    if (concession.isAmendment) {
        return true;
    }

    const awardNotice =
        await concessionPublicationReadOnlyRepository.findAwardNoticeByConcessionId(
            concession.id,
        );

    return awardNotice !== null;
}
