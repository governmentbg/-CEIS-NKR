import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import {
    bulgarianNoticePublicationNumberSequenceName,
    publicationNumberSequenceRepository,
} from "@/building-blocks/infrastructure/publication-numbering";
import {
    bgFormKeyPrefix,
    isInternalOnlyPublicationFormKey,
    PublicationFormStatus,
    type PublicationFormStatusChangedEvent,
    PublicationFormStatusChangedEvent as PublicationFormStatusChangedEventDefinition,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { openConcession } from "../../../concession";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";
import {
    areAllSiblingsPublished,
    loadPublicationSetSiblings,
} from "../concession-publication-set";

// A published award notice stamps its identity onto its link row and brings the
// concession into force. An amendment notice stops after stamping: it must not
// open anything or mint a Lot ID, and its change set is folded into the
// concession in force by the sibling
// publication-form-published-apply-concession-amendment handler. The stamping
// stays here for both kinds, because an amendment notice's own identity belongs
// on its link row before the row moves to the original.
//
// The link mirror's status is synced by the dedicated sync handler; this one
// reacts to the Published status and writes only the identity columns, so the two
// handlers cannot clobber each other's write.
//
// The concession opens only once every form of its opening set is published: a
// concession under Приложение № 4 above the threshold waits for its Формуляр
// and its TED notice both, and whichever publishes last brings it into force.
// Opening is idempotent under its row lock, so two last events cannot mint two
// Lot IDs (docs/adr/0023-zk-annex4-exception-concessions.md).
export const PublicationFormPublishedOpenConcession = {
    eventType: PublicationFormStatusChangedEventDefinition.type,
    name: "concessions.concession-publication.publication-form-published-open-concession",
    async handle(event: PublicationFormStatusChangedEvent): Promise<void> {
        const { publicationFormId, status, publishedAt } = event.payload;

        if (status !== PublicationFormStatus.Published) {
            return;
        }

        const reference =
            await publicationFormService.getPublishedNoticeReference(
                publicationFormId,
            );

        // The row is read under its own lock, and the decision to mint reads
        // that same locked row, so two overlapping deliveries of this event
        // cannot both see a null `publicationNumber` and both mint a value: a
        // burnt sequence value is a permanent gap in a nationally numbered
        // register. The worker's ambient transaction holds the lock for the
        // rest of this handler, so openConcession below also runs while it is
        // held.
        const link =
            await concessionPublicationRepository.findByPublicationFormIdForUpdate(
                publicationFormId,
            );

        if (!link) {
            return;
        }

        if (reference) {
            // A ЗПБ/ЗВ lot Формуляр publishes nowhere and is never shown
            // to the public, so it must never mint the registry's public
            // publication number, even though it reaches Published with
            // no counterparty reference just like a real Bulgarian notice.
            // A TED notice can also reach Published with no counterparty
            // reference (status polling with no `publicationId`), so minting
            // stays scoped to Bulgarian forms rather than every form lacking
            // a reference.
            const mintedSequence =
                link.formKey.startsWith(bgFormKeyPrefix) &&
                !isInternalOnlyPublicationFormKey(link.formKey) &&
                reference.publicationNumber === null &&
                link.publicationNumber === null
                    ? await publicationNumberSequenceRepository.nextValue(
                          bulgarianNoticePublicationNumberSequenceName,
                      )
                    : null;

            link.stampPublishedIdentity(
                reference.noticeIdentifier,
                reference.publicationNumber,
                mintedSequence,
            );
            await concessionPublicationRepository.stampPublishedIdentity(link);
        }

        if (link.isAmendmentNotice) {
            return;
        }

        const siblings = await loadPublicationSetSiblings(link);
        if (!areAllSiblingsPublished(siblings)) {
            return;
        }

        const result = await openConcession(
            link.concessionId,
            publishedAt ? new Date(publishedAt) : new Date(),
        );

        // A published notice whose concession cannot open is an inconsistency
        // that must surface as a failed job, not be silently absorbed.
        if (!result.isSuccess) {
            throw new Error(
                `Opening concession ${link.concessionId} after publication of form ${publicationFormId} failed: ${result.error.messageKeyword}`,
            );
        }
    },
} satisfies DomainEventHandler<PublicationFormStatusChangedEvent>;
