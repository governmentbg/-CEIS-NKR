import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import {
    type PublicationFormStatusChangedEvent,
    PublicationFormStatusChangedEvent as PublicationFormStatusChangedEventDefinition,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";

export const PublicationFormStatusChangedSyncConcessionPublication = {
    eventType: PublicationFormStatusChangedEventDefinition.type,
    name: "concessions.concession-publication.publication-form-status-changed-sync-concession-publication",
    async handle(event: PublicationFormStatusChangedEvent): Promise<void> {
        const concessionPublication =
            await concessionPublicationRepository.findByPublicationFormIdForUpdate(
                event.payload.publicationFormId,
            );

        if (!concessionPublication) {
            return;
        }

        const mirrored =
            await publicationFormService.resolveStatusToMirror(event);

        if (!mirrored) {
            return;
        }

        concessionPublication.syncStatus(mirrored.status, mirrored.publishedAt);

        await concessionPublicationRepository.update(concessionPublication);
    },
} satisfies DomainEventHandler<PublicationFormStatusChangedEvent>;
