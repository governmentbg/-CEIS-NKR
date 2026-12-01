import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import { logger } from "@/building-blocks/infrastructure/logging";
import {
    type PublicationFormSubmittedEvent,
    PublicationFormSubmittedEvent as PublicationFormSubmittedEventDefinition,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { concessionExecutionInfoRepository } from "../../infrastructure/concession-execution-info-repository";

// Completes a report's publication. The submitted event is raised for every
// publication form in the registry and each owner processes only its own, so
// a report — which no ConcessionPublication row points at — would otherwise
// never leave Submitting: the notice handlers return when they find no link.
// Ownership is resolved before processSubmission for the same reason the
// notice handler resolves it first — an attempt processed by the wrong owner is
// spent for the right one.
//
// The bg provider transmits nothing and has no status to poll, so the shared
// pipeline publishes the form in this same pass, and the report carries no
// law-dependent confirmation regime, so no option travels with the attempt.
export const PublicationFormSubmittedProcessExecutionInfoSubmission = {
    eventType: PublicationFormSubmittedEventDefinition.type,
    name: "concessions.concession-execution-info.publication-form-submitted-process-execution-info-submission",
    async handle(event: PublicationFormSubmittedEvent): Promise<void> {
        const executionInfo =
            await concessionExecutionInfoRepository.findByPublicationFormId(
                event.payload.publicationFormId,
            );

        if (!executionInfo) {
            return;
        }

        const result = await publicationFormService.processSubmission(
            event.payload.submissionId,
        );

        if (!result.isSuccess) {
            logger.error(
                new Error(result.error.messageKeyword),
                "Processing a scheduled execution information submission failed.",
                {
                    submissionId: event.payload.submissionId,
                    publicationFormId: event.payload.publicationFormId,
                },
            );

            return;
        }

        if (result.value.outcome === "skipped") {
            return;
        }

        executionInfo.syncStatus(result.value.formStatus);

        await concessionExecutionInfoRepository.save(executionInfo);
    },
} satisfies DomainEventHandler<PublicationFormSubmittedEvent>;
