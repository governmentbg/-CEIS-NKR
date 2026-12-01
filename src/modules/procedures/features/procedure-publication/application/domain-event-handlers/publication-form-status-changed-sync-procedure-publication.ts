import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import {
    type PublicationFormStatusChangedEvent,
    PublicationFormStatusChangedEvent as PublicationFormStatusChangedEventDefinition,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";

export const PublicationFormStatusChangedSyncProcedurePublication = {
    eventType: PublicationFormStatusChangedEventDefinition.type,
    name: "procedures.procedure-publication.publication-form-status-changed-sync-procedure-publication",
    async handle(event: PublicationFormStatusChangedEvent): Promise<void> {
        const procedurePublication =
            await procedurePublicationRepository.findByPublicationFormIdForUpdate(
                event.payload.publicationFormId,
            );

        if (!procedurePublication) {
            return;
        }

        const mirrored =
            await publicationFormService.resolveStatusToMirror(event);

        if (!mirrored) {
            return;
        }

        procedurePublication.syncStatus(mirrored.status, mirrored.publishedAt);

        await procedurePublicationRepository.update(procedurePublication);
    },
} satisfies DomainEventHandler<PublicationFormStatusChangedEvent>;
