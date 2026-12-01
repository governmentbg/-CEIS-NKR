import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import {
    PublicationFormStatus,
    type PublicationFormStatusChangedEvent,
    PublicationFormStatusChangedEvent as PublicationFormStatusChangedEventDefinition,
} from "@/building-blocks/publication-forms-shared";
import { applyConcessionAmendment } from "../../../concession";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";
import {
    areAllSiblingsPublished,
    loadPublicationSetSiblings,
} from "../concession-publication-set";

// The amendment counterpart of publication-form-published-open-concession: when
// an amendment notice is confirmed published, its change set is merged back into
// the concession in force instead of a new concession being opened
// (docs/adr/0012-concession-amendments.md, "Apply-back").
//
// A handler of its own rather than a branch inside the sibling, because the
// handler `name` is the durable idempotency key the domain-event queue dedupes
// on: apply-back can then retry without re-stamping published identity. Only an
// amendment notice triggers it, and the use case is idempotent, so a redelivered
// event does not double-apply.
//
// Apply-back waits for every form of the amendment's set to be published, as
// opening does for the award set
// (docs/adr/0023-zk-annex4-exception-concessions.md).
//
// Per the standing convention the handler opens no transaction of its own; the
// worker has already opened one.
export const PublicationFormPublishedApplyConcessionAmendment = {
    eventType: PublicationFormStatusChangedEventDefinition.type,
    name: "concessions.concession-publication.publication-form-published-apply-concession-amendment",
    async handle(event: PublicationFormStatusChangedEvent): Promise<void> {
        const { publicationFormId, status } = event.payload;

        if (status !== PublicationFormStatus.Published) {
            return;
        }

        const concessionPublication =
            await concessionPublicationRepository.findByPublicationFormId(
                publicationFormId,
            );

        if (!concessionPublication?.isAmendmentNotice) {
            return;
        }

        const siblings = await loadPublicationSetSiblings(
            concessionPublication,
        );
        if (!areAllSiblingsPublished(siblings)) {
            return;
        }

        const result = await applyConcessionAmendment(
            concessionPublication.concessionId,
        );

        // A published amendment notice that cannot be applied back leaves the
        // original and the amendment inconsistent; surface it as a failed job.
        if (!result.isSuccess) {
            throw new Error(
                `Applying amendment for concession ${concessionPublication.concessionId} after amendment notice ${publicationFormId} published failed: ${result.error.messageKeyword}`,
            );
        }
    },
} satisfies DomainEventHandler<PublicationFormStatusChangedEvent>;
