import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import {
    bulgarianNoticePublicationNumberSequenceName,
    publicationNumberSequenceRepository,
} from "@/building-blocks/infrastructure/publication-numbering";
import {
    bgFormKeyPrefix,
    isInternalOnlyPublicationFormKey,
    PublicationFormStatus,
    type PublicationFormStatusChangedEvent,
    PublicationFormStatusChangedEvent as PublicationFormStatusChangedEventDefinition,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { openProcedureSubmission } from "../../../procedure";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";

// A published notice stamps its identity (BT-701 + publication number) onto its
// link row, then — for a concession notice only — opens its procedure for
// offer submissions. A corrigendum stops after stamping: it must not re-open
// submission or mint a new Lot ID, and its change set is folded into the live
// original by the sibling publication-form-published-apply-procedure-amendment
// handler. The link mirror's status is synced by the dedicated sync handler;
// this one reacts to the Published status.
export const PublicationFormPublishedOpenProcedureSubmission = {
    eventType: PublicationFormStatusChangedEventDefinition.type,
    name: "procedures.procedure-publication.publication-form-published-open-procedure-submission",
    async handle(event: PublicationFormStatusChangedEvent): Promise<void> {
        const { publicationFormId, status, publishedAt } = event.payload;

        if (status !== PublicationFormStatus.Published) {
            return;
        }

        // The row is read under its own lock, and the decision to mint reads
        // that same locked row, so two overlapping deliveries of this event
        // cannot both see a null `publicationNumber` and both mint a value: a
        // burnt sequence value is a permanent gap in a nationally numbered
        // register. The worker's ambient transaction holds the lock for the
        // rest of this handler.
        const [procedurePublication, reference] = await Promise.all([
            procedurePublicationRepository.findByPublicationFormIdForUpdate(
                publicationFormId,
            ),
            publicationFormService.getPublishedNoticeReference(
                publicationFormId,
            ),
        ]);

        if (!procedurePublication) {
            return;
        }

        // Persist the published notice's identity on the link row so a later
        // corrigendum can chain off it without re-parsing the XML. Stamped for
        // both a concession notice and a corrigendum. A TED notice can reach
        // Published with no counterparty reference (status polling with no
        // `publicationId`), so minting stays scoped to Bulgarian forms rather
        // than every form lacking a reference.
        if (reference) {
            const mintedSequence =
                procedurePublication.formKey.startsWith(bgFormKeyPrefix) &&
                !isInternalOnlyPublicationFormKey(
                    procedurePublication.formKey,
                ) &&
                reference.publicationNumber === null &&
                procedurePublication.publicationNumber === null
                    ? await publicationNumberSequenceRepository.nextValue(
                          bulgarianNoticePublicationNumberSequenceName,
                      )
                    : null;

            procedurePublication.stampPublishedIdentity(
                reference.noticeIdentifier,
                reference.publicationNumber,
                mintedSequence,
            );
            await procedurePublicationRepository.stampPublishedIdentity(
                procedurePublication,
            );
        }

        if (procedurePublication.isCorrigendum) {
            return;
        }

        const result = await openProcedureSubmission(
            procedurePublication.procedureId,
            publishedAt ? new Date(publishedAt) : new Date(),
        );

        // A published notice whose procedure cannot open is an inconsistency
        // that must surface as a failed job, not be silently absorbed.
        if (!result.isSuccess) {
            throw new Error(
                `Opening procedure ${procedurePublication.procedureId} for submissions after publication of form ${publicationFormId} failed: ${result.error.messageKeyword}`,
            );
        }
    },
} satisfies DomainEventHandler<PublicationFormStatusChangedEvent>;
