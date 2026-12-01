import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import {
    isFailedPublicationAttempt,
    type PublicationFormStatusChangedEvent,
    PublicationFormStatusChangedEvent as PublicationFormStatusChangedEventDefinition,
} from "@/building-blocks/publication-forms-shared";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";
import {
    isHeldSibling,
    loadPublicationSetSiblings,
    lockPublicationSet,
    unwindPublicationSet,
} from "../concession-publication-set";

// An award notice that terminally missed publication sends its pending
// concession back to Draft so the author can fix the data and publish again on
// the same notice. Which transitions count as a failed attempt — and why the
// destination status alone cannot decide it — is documented on
// isFailedPublicationAttempt.
//
// A sibling held for this notice — the Формуляр of a concession under
// Приложение № 4 above the threshold, parked while TED decided — is withdrawn in
// the same transaction, so the officer gets both forms back editable
// (docs/adr/0023-zk-annex4-exception-concessions.md). A sibling that is no
// longer Submitted is skipped, so a redelivery is a no-op; one whose submission
// is processed after this runs is given back by the submitted handler instead.
export const PublicationFormFailedReturnConcessionToDraft = {
    eventType: PublicationFormStatusChangedEventDefinition.type,
    name: "concessions.concession-publication.publication-form-failed-return-concession-to-draft",
    async handle(event: PublicationFormStatusChangedEvent): Promise<void> {
        const { publicationFormId, status, previousStatus } = event.payload;

        if (
            !isFailedPublicationAttempt(
                status,
                previousStatus ?? null,
                event.payload.isWithdrawn ?? false,
            )
        ) {
            return;
        }

        const concessionPublication =
            await concessionPublicationRepository.findByPublicationFormId(
                publicationFormId,
            );

        if (!concessionPublication) {
            return;
        }

        await lockPublicationSet(concessionPublication);

        const heldSiblings = (
            await loadPublicationSetSiblings(concessionPublication)
        ).filter(isHeldSibling);

        await unwindPublicationSet(concessionPublication, status, heldSiblings);
    },
} satisfies DomainEventHandler<PublicationFormStatusChangedEvent>;
