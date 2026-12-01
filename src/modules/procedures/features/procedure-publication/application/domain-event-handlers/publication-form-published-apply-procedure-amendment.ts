import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import {
    PublicationFormStatus,
    type PublicationFormStatusChangedEvent,
    PublicationFormStatusChangedEvent as PublicationFormStatusChangedEventDefinition,
} from "@/building-blocks/publication-forms-shared";
import { applyProcedureAmendment } from "../../../procedure";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";

// The corrigendum counterpart of
// publication-form-published-open-procedure-submission: when an amendment's
// corrigendum is confirmed published in TED, its change set is merged back into
// the live original (docs/adr/0002-procedure-amendments.md, "Apply-back")
// instead of opening a procedure for offers. Only a corrigendum triggers this;
// the apply-back use case is idempotent, so a re-delivered event does not
// double-apply.
export const PublicationFormPublishedApplyProcedureAmendment = {
    eventType: PublicationFormStatusChangedEventDefinition.type,
    name: "procedures.procedure-publication.publication-form-published-apply-procedure-amendment",
    async handle(event: PublicationFormStatusChangedEvent): Promise<void> {
        const { publicationFormId, status } = event.payload;

        if (status !== PublicationFormStatus.Published) {
            return;
        }

        const procedurePublication =
            await procedurePublicationRepository.findByPublicationFormId(
                publicationFormId,
            );

        if (!procedurePublication?.isCorrigendum) {
            return;
        }

        const result = await applyProcedureAmendment(
            procedurePublication.procedureId,
        );

        // A published corrigendum that cannot be applied back leaves the
        // original and the amendment inconsistent; surface it as a failed job.
        if (!result.isSuccess) {
            throw new Error(
                `Applying amendment for procedure ${procedurePublication.procedureId} after corrigendum ${publicationFormId} published failed: ${result.error.messageKeyword}`,
            );
        }
    },
} satisfies DomainEventHandler<PublicationFormStatusChangedEvent>;
