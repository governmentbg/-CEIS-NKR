import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import { logger } from "@/building-blocks/infrastructure/logging";
import {
    type PublicationFormSubmittedEvent,
    PublicationFormSubmittedEvent as PublicationFormSubmittedEventDefinition,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";

// Ownership is resolved before processSubmission rather than after: the
// submitted event is raised for every publication form in the registry, and each
// owner module subscribes, so a handler that processed first and checked
// ownership second would consume another owner's submission — leaving that
// owner's handler to find the attempt already spent, skip, and never sync its
// mirror.
export const PublicationFormSubmittedSubmitToTed = {
    eventType: PublicationFormSubmittedEventDefinition.type,
    name: "procedures.procedure-publication.publication-form-submitted-submit-to-ted",
    async handle(event: PublicationFormSubmittedEvent): Promise<void> {
        const procedurePublication =
            await procedurePublicationRepository.findByPublicationFormId(
                event.payload.publicationFormId,
            );

        if (!procedurePublication) {
            return;
        }

        const result = await publicationFormService.processSubmission(
            event.payload.submissionId,
        );

        if (!result.isSuccess) {
            logger.error(
                new Error(result.error.messageKeyword),
                "Processing a scheduled publication form submission failed.",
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

        procedurePublication.syncStatus(result.value.formStatus);

        await procedurePublicationRepository.update(procedurePublication);
    },
} satisfies DomainEventHandler<PublicationFormSubmittedEvent>;
