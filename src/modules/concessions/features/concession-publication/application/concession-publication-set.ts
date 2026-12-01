import "server-only";

import {
    applicationLogActorContext,
    applicationLogModuleType,
    applicationLogOperationType,
    logCurrentUserOperation,
} from "@/building-blocks/application-log";
import {
    isInternalOnlyPublicationFormKey,
    PublicationFormStatus,
    publicationFormReadOnlyRepository,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { getConcession, returnConcessionToDraft } from "../../concession";
import type { ConcessionPublication } from "../domain/concession-publication";
import { concessionPublicationRepository } from "../infrastructure/concession-publication-repository";

// One other form of the set a publication belongs to, with its form's live
// status: the link row's mirror is written by a queued handler and would trail
// the very transition a handler is reacting to.
export interface ConcessionPublicationSetSibling {
    readonly publication: ConcessionPublication;
    readonly formStatus: PublicationFormStatus | null;
}

// The rows that publish together with this one: the same concession's rows of
// the same kind. A concession under Приложение № 4 above the threshold opens
// with its Формуляр and its TED notice, and an amendment of it may announce a
// corrigendum and a TED notice together; every other set is the row alone
// (docs/adr/0023-zk-annex4-exception-concessions.md). An original also holds
// the amendment notices earlier apply-backs moved onto it; they are published,
// so none of the questions below is changed by them.
export async function loadPublicationSetSiblings(
    publication: ConcessionPublication,
): Promise<ConcessionPublicationSetSibling[]> {
    const rows = await concessionPublicationRepository.findAllByConcessionId(
        publication.concessionId,
    );

    return Promise.all(
        rows
            .filter(
                (row) =>
                    row.id !== publication.id && row.kind === publication.kind,
            )
            .map(async (row) => ({
                publication: row,
                formStatus:
                    (
                        await publicationFormReadOnlyRepository.findById(
                            row.publicationFormId,
                        )
                    )?.status ?? null,
            })),
    );
}

// A handler that decides on its siblings' statuses takes the set's lock first:
// otherwise the held form's handler and its companion's failure could each read
// the other as still in flight, and the held form would never be given back.
export async function lockPublicationSet(
    publication: ConcessionPublication,
): Promise<void> {
    await concessionPublicationRepository.lockAllByConcessionId(
        publication.concessionId,
    );
}

// A form that would publish at submit is held while a sibling is still out
// with an external publisher, so the owner can complete it on that publisher's
// answer or give it back to the officer if the answer is a refusal.
export function shouldHoldPublication(
    siblings: readonly ConcessionPublicationSetSibling[],
    hasExternalPublisher: (formKey: string) => boolean,
): boolean {
    return siblings.some(
        (sibling) =>
            hasExternalPublisher(sibling.publication.formKey) &&
            sibling.formStatus !== PublicationFormStatus.Published,
    );
}

const inFlightOrPublishedStatuses = new Set<PublicationFormStatus>([
    PublicationFormStatus.Submitting,
    PublicationFormStatus.Submitted,
    PublicationFormStatus.Published,
]);

// An external sibling whose attempt is over without a publication. The set is
// handed over in one transaction, so a sibling that is neither in flight nor
// published was refused or reopened, and will not release a form held for it.
export function findEndedExternalSibling(
    siblings: readonly ConcessionPublicationSetSibling[],
    hasExternalPublisher: (formKey: string) => boolean,
): ConcessionPublicationSetSibling | undefined {
    return siblings.find(
        (sibling) =>
            hasExternalPublisher(sibling.publication.formKey) &&
            sibling.formStatus !== null &&
            !inFlightOrPublishedStatuses.has(sibling.formStatus),
    );
}

// A sibling parked by that hold: an internal-only form whose attempt is still
// at Submitted, waiting for its external companion's outcome.
export function isHeldSibling(
    sibling: ConcessionPublicationSetSibling,
): boolean {
    return (
        sibling.formStatus === PublicationFormStatus.Submitted &&
        isInternalOnlyPublicationFormKey(sibling.publication.formKey)
    );
}

export function areAllSiblingsPublished(
    siblings: readonly ConcessionPublicationSetSibling[],
): boolean {
    return siblings.every(
        (sibling) => sibling.formStatus === PublicationFormStatus.Published,
    );
}

// Gives the officer the whole set back after one of its forms missed
// publication: every held form is withdrawn and the concession returns to
// Draft. A form that has published cannot be given back, which is why it was
// held rather than published at submit. The withdrawal's own event is flagged,
// so the failure handler ignores it, and returning a draft to Draft is a no-op.
export async function unwindPublicationSet(
    failedPublication: ConcessionPublication,
    failedStatus: PublicationFormStatus,
    heldSiblings: readonly ConcessionPublicationSetSibling[],
): Promise<void> {
    for (const sibling of heldSiblings) {
        const withdrawResult = await publicationFormService.withdrawPublication(
            sibling.publication.publicationFormId,
        );

        if (!withdrawResult.isSuccess) {
            throw new Error(
                `Withdrawing held form ${sibling.publication.publicationFormId} after publication failure of form ${failedPublication.publicationFormId} failed: ${withdrawResult.error.messageKeyword}`,
            );
        }
    }

    const result = await returnConcessionToDraft(
        failedPublication.concessionId,
    );

    if (!result.isSuccess) {
        throw new Error(
            `Returning concession ${failedPublication.concessionId} to draft after publication failure of form ${failedPublication.publicationFormId} failed: ${result.error.messageKeyword}`,
        );
    }

    if (heldSiblings.length > 0) {
        await logHeldWithdrawal(failedPublication, heldSiblings, failedStatus);
    }
}

// The unwind runs in the worker, where there is no request session to read an
// actor from, so it is attributed to the officer whose publish put the set in
// flight — the last to update the concession, since publishing is what moved it
// to PendingPublication. `Withdrawn` also records an officer's deliberate
// withdrawal; this entry, with the failed form as its reason, is what tells the
// two apart.
async function logHeldWithdrawal(
    failedPublication: ConcessionPublication,
    heldSiblings: readonly ConcessionPublicationSetSibling[],
    failedStatus: PublicationFormStatus,
): Promise<void> {
    const concession = await getConcession(failedPublication.concessionId);
    const actorUserId = concession?.updatedByUserId ?? null;

    if (actorUserId === null) {
        return;
    }

    await applicationLogActorContext.runWithActor(
        { userId: actorUserId, ipAddress: null },
        () =>
            logCurrentUserOperation({
                moduleType: applicationLogModuleType.concession,
                operationType:
                    applicationLogOperationType.withdrawHeldConcessionPublications,
                context: {
                    concessionId: failedPublication.concessionId,
                    failedConcessionPublicationId: failedPublication.id,
                    failedFormStatus: failedStatus,
                    withdrawnConcessionPublicationIds: heldSiblings.map(
                        (sibling) => sibling.publication.id,
                    ),
                },
            }),
    );
}
