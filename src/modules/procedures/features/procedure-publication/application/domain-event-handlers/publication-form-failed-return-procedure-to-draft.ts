import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import {
    isFailedPublicationAttempt,
    type PublicationFormStatusChangedEvent,
    PublicationFormStatusChangedEvent as PublicationFormStatusChangedEventDefinition,
} from "@/building-blocks/publication-forms-shared";
import { returnProcedureToDraft } from "../../../procedure";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";

// A procedure notice that terminally missed publication sends its pending
// procedure back to Draft so the author can fix the data and publish again.
// Which transitions count as a failed attempt — and why the destination status
// alone cannot decide it — is documented on isFailedPublicationAttempt.
export const PublicationFormFailedReturnProcedureToDraft = {
    eventType: PublicationFormStatusChangedEventDefinition.type,
    name: "procedures.procedure-publication.publication-form-failed-return-procedure-to-draft",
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

        const procedurePublication =
            await procedurePublicationRepository.findByPublicationFormId(
                publicationFormId,
            );

        if (!procedurePublication) {
            return;
        }

        const result = await returnProcedureToDraft(
            procedurePublication.procedureId,
        );

        if (!result.isSuccess) {
            throw new Error(
                `Returning procedure ${procedurePublication.procedureId} to draft after publication failure of form ${publicationFormId} failed: ${result.error.messageKeyword}`,
            );
        }
    },
} satisfies DomainEventHandler<PublicationFormStatusChangedEvent>;
