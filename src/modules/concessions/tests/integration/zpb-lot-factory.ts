import { expect } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
    PublicationFormSubmittedEvent,
} from "@/building-blocks/publication-forms-shared";
import { expectSuccessResult } from "@/tests/default-assertions";
import { capturedDomainEvents } from "@/tests/integration/context";
import { completeAnswers } from "@/tests/integration/publication-form-answers";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { submitConcessionForPublicationAction } from "../../features/concession/application/submit-concession-for-publication/submit-concession-for-publication.action";
import { concessionRepository } from "../../features/concession/infrastructure/concession-repository";
import { createConcessionPublicationAction } from "../../features/concession-publication/application/create-concession-publication/create-concession-publication.action";
import { PublicationFormPublishedOpenConcession } from "../../features/concession-publication/application/domain-event-handlers/publication-form-published-open-concession";
import { PublicationFormStatusChangedSyncConcessionPublication } from "../../features/concession-publication/application/domain-event-handlers/publication-form-status-changed-sync-concession-publication";
import { PublicationFormSubmittedSubmitToTed } from "../../features/concession-publication/application/domain-event-handlers/publication-form-submitted-submit-to-ted";
import { getConcessionPublicationView } from "../../features/concession-publication/application/get-concession-publication/get-concession-publication";
import { saveConcessionPublicationDraftAction } from "../../features/concession-publication/application/save-concession-publication-draft/save-concession-publication-draft.action";
import { validateConcessionPublicationDraftAction } from "../../features/concession-publication/application/validate-concession-publication-draft/validate-concession-publication-draft.action";
import { ConcessionPublicationFormKey } from "../../features/concession-publication/domain/concession-publication-form-key";
import {
    attachRequiredConcessionDocuments,
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createSpecialLawConcession,
} from "./concession-initial-data-factory";

export interface ZpbPublication {
    readonly concessionId: string;
    readonly concessionPublicationId: string;
    readonly publicationFormId: string;
}

export async function createZpbPublication({
    label,
    documents = "all",
    isLocated = true,
}: {
    readonly label: string;
    readonly documents?: "all" | "none";
    // False leaves the point on the map unset, so a test can hit the publish
    // gate's presence check.
    readonly isLocated?: boolean;
}): Promise<ZpbPublication> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName(`${label} Municipality`),
        concedentName: uniqueName(`${label} Concedent`),
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        law: ConcessionLaw.Zpb,
        concessionName: uniqueName(`${label} Концесия за добив`),
    });
    if (isLocated) {
        await completeSpecialLawConcessionData({ concessionId });
    }

    if (documents === "all") {
        await attachRequiredConcessionDocuments({
            concessionId,
            law: ConcessionLaw.Zpb,
        });
    }

    const createResult = await createConcessionPublicationAction({
        concessionId,
    });
    expectSuccessResult(createResult);
    const { concessionPublicationId } = createResult.value;

    const link = await prisma.concessionPublication.findUniqueOrThrow({
        where: { id: concessionPublicationId },
        select: { publicationFormId: true, formKey: true },
    });
    expect(link.formKey).toBe(
        ConcessionPublicationFormKey.BgZpbOpenConcessionLot,
    );

    return {
        concessionId,
        concessionPublicationId,
        publicationFormId: link.publicationFormId,
    };
}

export async function createValidatedZpbPublication(options: {
    readonly label: string;
    readonly documents?: "all" | "none";
    readonly isLocated?: boolean;
}): Promise<ZpbPublication> {
    const publication = await createZpbPublication(options);
    const view = await getConcessionPublicationView(
        publication.concessionId,
        publication.concessionPublicationId,
    );
    expectSuccessResult(view);
    const model = view.value.publication?.model;

    if (!model) {
        throw new Error("Expected the Формуляр to be rendered.");
    }

    expectSuccessResult(
        await saveConcessionPublicationDraftAction({
            concessionPublicationId: publication.concessionPublicationId,
            answers: completeAnswers(model.schema, model.answers),
        }),
    );

    const validationResult = await validateConcessionPublicationDraftAction({
        concessionPublicationId: publication.concessionPublicationId,
    });
    expectSuccessResult(validationResult);
    expect(validationResult.value.passed).toBe(true);

    return publication;
}

export async function processScheduledSubmission(
    publicationFormId: string,
): Promise<void> {
    const submittedEvent = capturedDomainEvents.find(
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

export function capturedPublishedEvent(
    publicationFormId: string,
): PublicationFormStatusChangedEvent {
    const event = capturedDomainEvents.find(
        (candidate) =>
            candidate.type === PublicationFormStatusChangedEvent.type &&
            candidate.payload.publicationFormId === publicationFormId &&
            candidate.payload.status === PublicationFormStatus.Published,
    );

    if (!event) {
        throw new Error("Expected a published status-changed event.");
    }

    return event as unknown as PublicationFormStatusChangedEvent;
}

// Drives a ЗПБ lot through the whole финализиране: the form submits, publishes
// at submit, the link mirrors the status and the lot opens with a minted Lot ID
// — the state every amendment scenario starts from.
export async function openZpbLot(label: string): Promise<ZpbPublication> {
    const publication = await createValidatedZpbPublication({ label });
    const publishResult = await submitConcessionForPublicationAction({
        concessionId: publication.concessionId,
    });
    expectSuccessResult(publishResult);
    expect(publishResult.value.outcome).toBe("submitted");
    await processScheduledSubmission(publication.publicationFormId);

    const publishedEvent = capturedPublishedEvent(
        publication.publicationFormId,
    );
    await PublicationFormStatusChangedSyncConcessionPublication.handle(
        publishedEvent,
    );
    await PublicationFormPublishedOpenConcession.handle(publishedEvent);

    return publication;
}

export async function loadRequiredConcession(concessionId: string) {
    const concession = await concessionRepository.findById(concessionId);
    if (!concession) {
        throw new Error(`Expected concession ${concessionId} to exist.`);
    }

    return concession;
}
