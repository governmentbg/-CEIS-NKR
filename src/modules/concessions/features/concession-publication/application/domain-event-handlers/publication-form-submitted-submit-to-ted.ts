import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import { logger } from "@/building-blocks/infrastructure/logging";
import {
    PublicationFormStatus,
    type PublicationFormSubmittedEvent,
    PublicationFormSubmittedEvent as PublicationFormSubmittedEventDefinition,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { getConcession } from "../../../concession";
import type { ConcessionPublication } from "../../domain/concession-publication";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";
import {
    type ConcessionPublicationSetSibling,
    findEndedExternalSibling,
    isHeldSibling,
    loadPublicationSetSiblings,
    lockPublicationSet,
    shouldHoldPublication,
    unwindPublicationSet,
} from "../concession-publication-set";

// Performs the external hand-over for a concession's own notice. Ownership is
// resolved before processSubmission rather than after: the submitted event is
// raised for every publication form in the registry, and each owner module
// subscribes, so a handler that processed first and checked ownership second
// would consume another owner's submission — leaving that owner's handler to
// find the attempt already spent, skip, and never sync its mirror.
//
// The concession's law travels with the attempt because the publication form
// does not record it, and the national amendment notice waits for a Държавен
// вестник issue under ЗК only. So does the hold: a form that would publish at
// submit parks while a sibling of its set is still out with TED, which only
// this module can see (docs/adr/0023-zk-annex4-exception-concessions.md). The
// handler name is a durable idempotency key and predates the hold.
//
// The set is unwound here too when its forms' outcomes cross: TED refusing at
// hand-over reopens its form without a status event, and a form held after its
// companion's attempt already ended has nothing left to release it.
export const PublicationFormSubmittedSubmitToTed = {
    eventType: PublicationFormSubmittedEventDefinition.type,
    name: "concessions.concession-publication.publication-form-submitted-submit-to-ted",
    async handle(event: PublicationFormSubmittedEvent): Promise<void> {
        const concessionPublication =
            await concessionPublicationRepository.findByPublicationFormId(
                event.payload.publicationFormId,
            );

        if (!concessionPublication) {
            return;
        }

        await lockPublicationSet(concessionPublication);

        const [concession, siblings] = await Promise.all([
            getConcession(concessionPublication.concessionId),
            loadPublicationSetSiblings(concessionPublication),
        ]);

        const holdPublication = shouldHoldPublication(
            siblings,
            hasExternalPublisher,
        );

        const result = await publicationFormService.processSubmission(
            event.payload.submissionId,
            { concessionLaw: concession?.law, holdPublication },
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

        const { outcome, formStatus } = result.value;

        if (outcome === "skipped") {
            return;
        }

        concessionPublication.syncStatus(formStatus);

        await concessionPublicationRepository.update(concessionPublication);

        await unwindCrossedOutcome(
            concessionPublication,
            siblings,
            holdPublication && formStatus === PublicationFormStatus.Submitted,
            outcome === "submitted" ? null : formStatus,
        );
    },
} satisfies DomainEventHandler<PublicationFormSubmittedEvent>;

function hasExternalPublisher(formKey: string): boolean {
    return publicationFormService.hasExternalPublisher(formKey);
}

async function unwindCrossedOutcome(
    concessionPublication: ConcessionPublication,
    siblings: readonly ConcessionPublicationSetSibling[],
    isHeld: boolean,
    refusedStatus: PublicationFormStatus | null,
): Promise<void> {
    if (isHeld) {
        const endedCompanion = findEndedExternalSibling(
            siblings,
            hasExternalPublisher,
        );

        if (endedCompanion?.formStatus) {
            await unwindPublicationSet(
                endedCompanion.publication,
                endedCompanion.formStatus,
                [
                    {
                        publication: concessionPublication,
                        formStatus: PublicationFormStatus.Submitted,
                    },
                ],
            );
        }

        return;
    }

    if (
        refusedStatus === null ||
        !hasExternalPublisher(concessionPublication.formKey)
    ) {
        return;
    }

    const heldSiblings = siblings.filter(isHeldSibling);

    if (heldSiblings.length > 0) {
        await unwindPublicationSet(
            concessionPublication,
            refusedStatus,
            heldSiblings,
        );
    }
}
