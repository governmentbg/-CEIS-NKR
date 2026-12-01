import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import {
    enqueuePublicationFormDocument,
    PublicationFormStatus,
    type PublicationFormStatusChangedEvent,
    PublicationFormStatusChangedEvent as PublicationFormStatusChangedEventDefinition,
} from "@/building-blocks/publication-forms-shared";
import { concessionExecutionInfoReadOnlyRepository } from "../../infrastructure/concession-execution-info-read-only-repository";
import { concessionExecutionInfoDocumentTitle } from "../concession-execution-info-document-title";

// Schedules the report's document as soon as the report is published, so the
// register holds it before anyone asks for it — the public concession page
// links the download. The work itself runs on its own retrying queue, since
// this handler runs inside the domain-event worker's transaction.
//
// The title is resolved here because only this feature knows the report is
// named by its year and concession; the row is read for those alone.
export const PublicationFormPublishedStoreExecutionInfoDocument = {
    eventType: PublicationFormStatusChangedEventDefinition.type,
    name: "concessions.concession-execution-info.publication-form-published-store-execution-info-document",
    async handle(event: PublicationFormStatusChangedEvent): Promise<void> {
        const { publicationFormId, status } = event.payload;

        if (status !== PublicationFormStatus.Published) {
            return;
        }

        const naming =
            await concessionExecutionInfoReadOnlyRepository.findNamingByPublicationFormId(
                publicationFormId,
            );

        if (!naming) {
            return;
        }

        await enqueuePublicationFormDocument({
            publicationFormId,
            ...concessionExecutionInfoDocumentTitle(naming),
        });
    },
} satisfies DomainEventHandler<PublicationFormStatusChangedEvent>;
