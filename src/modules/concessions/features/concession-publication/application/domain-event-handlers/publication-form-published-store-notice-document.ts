import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import {
    enqueuePublicationFormDocument,
    PublicationFormStatus,
    type PublicationFormStatusChangedEvent,
    PublicationFormStatusChangedEvent as PublicationFormStatusChangedEventDefinition,
} from "@/building-blocks/publication-forms-shared";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";
import { concessionPublicationFormTitleKeyword } from "../concession-publication-form-title-keyword";

// Schedules the published notice document as soon as the notice is published,
// so the register holds it before anyone asks for it — the public detail page
// already links the download. The work itself runs on its own retrying queue:
// rendering reaches TED, and this handler runs inside the domain-event worker's
// transaction.
//
// The title is resolved here because only this module knows what a form key is
// called. The publication row is read for the form key alone, which is stamped
// at creation and immutable, so this is unaffected by apply-back moving the row
// from the amendment onto the original.
export const PublicationFormPublishedStoreNoticeDocument = {
    eventType: PublicationFormStatusChangedEventDefinition.type,
    name: "concessions.concession-publication.publication-form-published-store-notice-document",
    async handle(event: PublicationFormStatusChangedEvent): Promise<void> {
        const { publicationFormId, status } = event.payload;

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

        await enqueuePublicationFormDocument({
            publicationFormId,
            titleKeyword: concessionPublicationFormTitleKeyword(
                concessionPublication.formKey,
            ),
        });
    },
} satisfies DomainEventHandler<PublicationFormStatusChangedEvent>;
