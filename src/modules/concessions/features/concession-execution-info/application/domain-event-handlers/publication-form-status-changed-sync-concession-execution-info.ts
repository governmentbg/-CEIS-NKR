import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import {
    type PublicationFormStatusChangedEvent,
    PublicationFormStatusChangedEvent as PublicationFormStatusChangedEventDefinition,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { concessionExecutionInfoRepository } from "../../infrastructure/concession-execution-info-repository";

// Mirrors the form's status onto the report row, so the list and the public
// page can filter without loading every form. The status-changed event is
// raised for every publication form in the registry; a form no report owns is
// another module's and is left alone.
export const PublicationFormStatusChangedSyncConcessionExecutionInfo = {
    eventType: PublicationFormStatusChangedEventDefinition.type,
    name: "concessions.concession-execution-info.publication-form-status-changed-sync-concession-execution-info",
    async handle(event: PublicationFormStatusChangedEvent): Promise<void> {
        const executionInfo =
            await concessionExecutionInfoRepository.findByPublicationFormIdForUpdate(
                event.payload.publicationFormId,
            );

        if (!executionInfo) {
            return;
        }

        const mirrored =
            await publicationFormService.resolveStatusToMirror(event);

        if (!mirrored) {
            return;
        }

        executionInfo.syncStatus(mirrored.status, mirrored.publishedAt);

        await concessionExecutionInfoRepository.save(executionInfo);
    },
} satisfies DomainEventHandler<PublicationFormStatusChangedEvent>;
