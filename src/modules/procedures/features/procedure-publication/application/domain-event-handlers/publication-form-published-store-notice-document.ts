import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import {
    enqueuePublicationFormDocument,
    PublicationFormStatus,
    type PublicationFormStatusChangedEvent,
    PublicationFormStatusChangedEvent as PublicationFormStatusChangedEventDefinition,
} from "@/building-blocks/publication-forms-shared";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";
import { enqueueProcedureCorrigendumNoticeDocument } from "../procedure-corrigendum-notice/procedure-corrigendum-notice-document-job";
import { publicationFormDocumentTitleKeyword } from "../publication-form-title-keyword";

// Schedules the published notice document as soon as the notice is published,
// so the register holds it before anyone asks for it. The work itself runs on
// its own retrying queue: rendering reaches TED, and this handler runs inside
// the domain-event worker's transaction.
//
// The title is resolved here because only this module knows whether a form key
// is the concession notice or a corrigendum of it.
export const PublicationFormPublishedStoreNoticeDocument = {
    eventType: PublicationFormStatusChangedEventDefinition.type,
    name: "procedures.procedure-publication.publication-form-published-store-notice-document",
    async handle(event: PublicationFormStatusChangedEvent): Promise<void> {
        const { publicationFormId, status } = event.payload;

        if (status !== PublicationFormStatus.Published) {
            return;
        }

        const procedurePublication =
            await procedurePublicationRepository.findByPublicationFormId(
                publicationFormId,
            );

        if (!procedurePublication) {
            return;
        }

        await enqueuePublicationFormDocument({
            publicationFormId,
            titleKeyword: publicationFormDocumentTitleKeyword(
                procedurePublication.formKey,
                procedurePublication.kind,
            ),
        });

        if (procedurePublication.hasCorrigendumNotice) {
            await enqueueProcedureCorrigendumNoticeDocument({
                procedurePublicationId: procedurePublication.id,
            });
        }
    },
} satisfies DomainEventHandler<PublicationFormStatusChangedEvent>;
