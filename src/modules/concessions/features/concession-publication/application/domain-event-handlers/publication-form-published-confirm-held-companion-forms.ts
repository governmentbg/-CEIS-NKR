import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import {
    PublicationFormStatus,
    type PublicationFormStatusChangedEvent,
    PublicationFormStatusChangedEvent as PublicationFormStatusChangedEventDefinition,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";
import {
    isHeldSibling,
    loadPublicationSetSiblings,
} from "../concession-publication-set";

// Completes the forms held for this one. When the TED notice of a concession
// under Приложение № 4 publishes, the Формуляр parked beside it at submit is
// confirmed with the TED notice's own publication date, so both forms — and
// the Lot ID the opening mints — carry one date
// (docs/adr/0023-zk-annex4-exception-concessions.md).
//
// Only internal-only siblings still at Submitted are touched. That excludes a
// national notice parked for a Държавен вестник issue, which waits for its own
// officer, and makes a redelivered event a no-op. The confirmation raises the
// held form's own Published event, which is what opens the concession or
// applies the amendment once the whole set is through. Per the standing
// convention the handler opens no transaction of its own.
export const PublicationFormPublishedConfirmHeldCompanionForms = {
    eventType: PublicationFormStatusChangedEventDefinition.type,
    name: "concessions.concession-publication.publication-form-published-confirm-held-companion-forms",
    async handle(event: PublicationFormStatusChangedEvent): Promise<void> {
        const { publicationFormId, status, publishedAt } = event.payload;

        if (status !== PublicationFormStatus.Published) {
            return;
        }

        const concessionPublication =
            await concessionPublicationRepository.findByPublicationFormId(
                publicationFormId,
            );

        if (!concessionPublication) {
            return;
        }

        const heldSiblings = (
            await loadPublicationSetSiblings(concessionPublication)
        ).filter(isHeldSibling);

        for (const sibling of heldSiblings) {
            const result = await publicationFormService.confirmPublication(
                sibling.publication.publicationFormId,
                {
                    publishedAt: publishedAt
                        ? new Date(publishedAt)
                        : undefined,
                    confirmedBy: "companion",
                },
            );

            if (!result.isSuccess) {
                throw new Error(
                    `Confirming held form ${sibling.publication.publicationFormId} after publication of form ${publicationFormId} failed: ${result.error.messageKeyword}`,
                );
            }
        }
    },
} satisfies DomainEventHandler<PublicationFormStatusChangedEvent>;
