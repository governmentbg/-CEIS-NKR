import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { createUuid } from "@/building-blocks/domain/ids";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
    PublicationFormSubmittedEvent,
} from "@/building-blocks/publication-forms-shared";
import { ProcedureCompletedEvent } from "@/modules/procedures/contract";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    closeCompletedProcedureBatch,
    createCompletedProcedure,
} from "@/tests/integration/completed-procedure-initial-data-factory";
import { capturedDomainEvents } from "@/tests/integration/context";
import { completeAnswers } from "@/tests/integration/publication-form-answers";

import {
    attachRequiredConcessionDocuments,
    buildConcessionBasicDataInput,
} from "../../../../tests/integration/concession-initial-data-factory";
import { CreateConcessionFromProcedure } from "../../../concession/application/domain-event-handlers/create-concession-from-procedure";
import { submitConcessionForPublicationAction } from "../../../concession/application/submit-concession-for-publication/submit-concession-for-publication.action";
import { updateConcessionBasicDataAction } from "../../../concession/application/update-concession-basic-data/update-concession-basic-data.action";
import { concessionRepository } from "../../../concession/infrastructure/concession-repository";
import { confirmConcessionGazettePublicationAction } from "../../application/confirm-concession-gazette-publication/confirm-concession-gazette-publication.action";
import { createConcessionPublicationAction } from "../../application/create-concession-publication/create-concession-publication.action";
import { PublicationFormPublishedOpenConcession } from "../../application/domain-event-handlers/publication-form-published-open-concession";
import { PublicationFormStatusChangedSyncConcessionPublication } from "../../application/domain-event-handlers/publication-form-status-changed-sync-concession-publication";
import { PublicationFormSubmittedSubmitToTed } from "../../application/domain-event-handlers/publication-form-submitted-submit-to-ted";
import { getConcessionPublicationView } from "../../application/get-concession-publication/get-concession-publication";
import { saveConcessionPublicationDraftAction } from "../../application/save-concession-publication-draft/save-concession-publication-draft.action";
import { validateConcessionPublicationDraftAction } from "../../application/validate-concession-publication-draft/validate-concession-publication-draft.action";

// Shared scaffolding for the below-threshold ЗК award notice, the one concession
// notice whose publication an officer confirms rather than a publisher reports
// (docs/adr/0008). It drives a real completed procedure through the handler that
// mints the concession, fills the notice, submits it and hands the attempt to
// the provider, through the same Server Actions and domain-event handlers
// production uses. Kept beside the specs that use it because completing an
// authored notice is too much machinery to state twice.

export interface SubmittedZkConcession {
    readonly concessionId: string;
    readonly concessionPublicationId: string;
    readonly publicationFormId: string;
}

// The Държавен вестник issue an officer reports for a parked notice. Its date is
// in the past, since the notice has already appeared by the time anyone can
// report the issue that carried it.
export const stateGazetteIssue = {
    number: "бр. 62 от 2026 г.",
    date: new Date("2026-07-28T00:00:00.000Z"),
} as const;

// A below-threshold ЗК concession, which is the one case routed to the Bulgarian
// award notice whose publication an officer confirms. It is born of a completed
// procedure because the ЗК ⟺ procedure invariant admits no other origin. Left
// with the concession awaiting a publisher and the notice submitted — the state
// an officer's confirmation or withdrawal is the only way out of.
export async function createSubmittedZkConcession(
    namePrefix = "GazetteConc",
): Promise<SubmittedZkConcession> {
    const procedure = await createCompletedProcedure({
        namePrefix,
        isAboveEuropeanThreshold: false,
    });
    await closeCompletedProcedureBatch(procedure.procedureId);

    await CreateConcessionFromProcedure.handle(
        ProcedureCompletedEvent.create({ procedureId: procedure.procedureId }),
    );

    const concession = await concessionRepository.findByProcedureId(
        procedure.procedureId,
    );
    if (!concession) {
        throw new Error(
            "Expected the completed procedure to mint a concession.",
        );
    }

    // The economic activities and the EU-funding answer are stated because the
    // ЗК notice declares both mandatory and binds both: the concession's own
    // publish gate leaves them optional, so a draft completed with less reaches
    // PendingPublication with a notice whose locked fields cannot validate.
    expectSuccessResult(
        await updateConcessionBasicDataAction(
            buildConcessionBasicDataInput(concession, {
                contractSignedOn: new Date("2026-05-01T00:00:00.000Z"),
                contractStartsOn: new Date("2026-06-01T00:00:00.000Z"),
                economicActivities: [
                    {
                        key: createUuid(),
                        description:
                            "Извършване на търговска дейност с обекта на концесията",
                    },
                ],
                euFundedProject: false,
            }),
        ),
    );

    await attachRequiredConcessionDocuments({
        concessionId: concession.id,
        law: ConcessionLaw.Zk,
    });

    const createPublicationResult = await createConcessionPublicationAction({
        concessionId: concession.id,
    });
    expectSuccessResult(createPublicationResult);
    const { concessionPublicationId } = createPublicationResult.value;

    // The ЗК award notice is a Bulgarian form, so it is validated in-process
    // against its own rules rather than by TED: it has to be genuinely filled
    // in before the checkpoint can pass.
    const view = await getConcessionPublicationView(
        concession.id,
        concessionPublicationId,
    );
    expectSuccessResult(view);
    const model = view.value.publication?.model;
    if (!model) {
        throw new Error("Expected the publication form to be rendered.");
    }

    expectSuccessResult(
        await saveConcessionPublicationDraftAction({
            concessionPublicationId,
            answers: completeAnswers(model.schema, model.answers),
        }),
    );

    expectSuccessResult(
        await validateConcessionPublicationDraftAction({
            concessionPublicationId,
        }),
    );

    const submitResult = await submitConcessionForPublicationAction({
        concessionId: concession.id,
    });
    expectSuccessResult(submitResult);
    if (submitResult.value.outcome !== "submitted") {
        throw new Error("Expected the submit to schedule a submission.");
    }

    const link = await prisma.concessionPublication.findUniqueOrThrow({
        where: { id: concessionPublicationId },
        select: { publicationFormId: true },
    });

    await processScheduledSubmission(link.publicationFormId);

    return {
        concessionId: concession.id,
        concessionPublicationId,
        publicationFormId: link.publicationFormId,
    };
}

// The submit only schedules the hand-over; the worker performs it. Without this
// the notice sits at Submitting, which is not the state an officer is ever asked
// to confirm.
export async function processScheduledSubmission(
    publicationFormId: string,
): Promise<void> {
    // The last one, not the first: a re-submitted notice has an earlier attempt's
    // event still in the captured list, and processing that one again is a no-op
    // that leaves the current attempt stuck at Submitting.
    const submittedEvent = capturedDomainEvents.findLast(
        (event) =>
            event.type === PublicationFormSubmittedEvent.type &&
            event.payload.publicationFormId === publicationFormId,
    );

    if (!submittedEvent) {
        throw new Error("Expected a publication-form-submitted event.");
    }

    await PublicationFormSubmittedSubmitToTed.handle(
        PublicationFormSubmittedEvent.create({
            publicationFormId,
            submissionId: String(submittedEvent.payload.submissionId),
        }),
    );
}

// The published event is what opens the concession, exactly as it does on the
// TED branch; the worker would deliver it, so the test delivers it too.
export async function deliverPublishedEvents(
    publicationFormId: string,
): Promise<void> {
    const events = capturedDomainEvents.filter(
        (event) =>
            event.type === PublicationFormStatusChangedEvent.type &&
            event.payload.publicationFormId === publicationFormId &&
            event.payload.status === PublicationFormStatus.Published,
    );

    for (const event of events) {
        const published = PublicationFormStatusChangedEvent.create({
            publicationFormId,
            status: PublicationFormStatus.Published,
            previousStatus: PublicationFormStatus.Submitted,
            publishedAt: String(event.payload.publishedAt ?? "") || null,
        });

        await PublicationFormStatusChangedSyncConcessionPublication.handle(
            published,
        );
        await PublicationFormPublishedOpenConcession.handle(published);
    }
}

// The officer reports the issue that carried the notice, which is what publishes
// it. The concession stays PendingPublication until the queued handler runs;
// callers that need it open deliver the events with deliverPublishedEvents.
export async function confirmZkGazettePublication({
    concessionPublicationId,
}: Pick<SubmittedZkConcession, "concessionPublicationId">): Promise<void> {
    expectSuccessResult(
        await confirmConcessionGazettePublicationAction({
            concessionPublicationId,
            stateGazetteIssueNumber: stateGazetteIssue.number,
            stateGazetteIssueDate: stateGazetteIssue.date,
        }),
    );
}

// Drives a below-threshold ЗК notice all the way to published and its concession
// to Open, with a real published award notice under the concession.
export async function openZkConcession(
    namePrefix = "OpenZkConc",
): Promise<SubmittedZkConcession> {
    const publication = await createSubmittedZkConcession(namePrefix);
    await confirmZkGazettePublication(publication);
    await deliverPublishedEvents(publication.publicationFormId);

    return publication;
}
