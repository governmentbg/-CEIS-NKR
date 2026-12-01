import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { failureKind } from "@/building-blocks/domain/result";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
    PublicationFormSubmittedEvent,
} from "@/building-blocks/publication-forms-shared";
import { answerKey } from "@/building-blocks/publication-forms-shared/domain";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { capturedDomainEvents } from "@/tests/integration/context";
import { completeAnswers } from "@/tests/integration/publication-form-answers";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    attachConcessionDocument,
    attachRequiredConcessionDocuments,
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createSpecialLawConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { submitConcessionForPublicationAction } from "../../../concession/application/submit-concession-for-publication/submit-concession-for-publication.action";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { concessionRepository } from "../../../concession/infrastructure/concession-repository";
import { ConcessionDocumentType } from "../../../concession-documents/domain/concession-document-type";
import { createConcessionPublicationAction } from "../../application/create-concession-publication/create-concession-publication.action";
import { PublicationFormPublishedOpenConcession } from "../../application/domain-event-handlers/publication-form-published-open-concession";
import { PublicationFormStatusChangedSyncConcessionPublication } from "../../application/domain-event-handlers/publication-form-status-changed-sync-concession-publication";
import { PublicationFormSubmittedSubmitToTed } from "../../application/domain-event-handlers/publication-form-submitted-submit-to-ted";
import { getConcessionPublicationView } from "../../application/get-concession-publication/get-concession-publication";
import { saveConcessionPublicationDraftAction } from "../../application/save-concession-publication-draft/save-concession-publication-draft.action";
import { validateConcessionPublicationDraftAction } from "../../application/validate-concession-publication-draft/validate-concession-publication-draft.action";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";

// Municipal concedent (2), mineral water (4), null threshold (7).
const zvLotIdPattern = /^2247-\d+\/\d{2}\.\d{2}\.\d{4}$/;

interface ZvPublication {
    readonly concessionId: string;
    readonly concessionPublicationId: string;
    readonly publicationFormId: string;
    readonly organizationName: string;
    readonly concedentName: string;
}

async function createZvPublication({
    label,
    documents = "all",
}: {
    readonly label: string;
    readonly documents?: "all" | "contractOnly";
}): Promise<ZvPublication> {
    const organizationName = uniqueName(`${label} Municipality`);
    const concedentName = uniqueName(`${label} Concedent`);
    const { organizationId } = await createConcessionOfficer({
        organizationName,
        concedentName,
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        law: ConcessionLaw.Zv,
        concessionName: uniqueName(`${label} Концесия за минерална вода`),
    });
    await completeSpecialLawConcessionData({ concessionId });

    if (documents === "all") {
        await attachRequiredConcessionDocuments({
            concessionId,
            law: ConcessionLaw.Zv,
        });
    } else {
        await attachConcessionDocument({
            concessionId,
            law: ConcessionLaw.Zv,
            type: ConcessionDocumentType.ContractOriginal,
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
        ConcessionPublicationFormKey.BgZvOpenConcessionLot,
    );

    return {
        concessionId,
        concessionPublicationId,
        publicationFormId: link.publicationFormId,
        organizationName,
        concedentName,
    };
}

async function createValidatedZvPublication(options: {
    readonly label: string;
    readonly documents?: "all" | "contractOnly";
}): Promise<ZvPublication> {
    const publication = await createZvPublication(options);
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

async function processScheduledSubmission(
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

function capturedPublishedEvent(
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

describe("submitConcessionForPublicationAction for a ЗВ open-lot Формуляр", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("refuses a concession carrying the contract but no concessionaire-selection decision", async () => {
            // Arrange
            const { concessionId } = await createValidatedZvPublication({
                label: "ZvNoDecision",
                documents: "contractOnly",
            });

            // Act
            const result = await submitConcessionForPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("notReadyToPublish");
            if (result.value.outcome === "notReadyToPublish") {
                expectFailureResult(result.value.validation.documents, {
                    kind: failureKind.validation,
                    issuePaths: [
                        ["type", ConcessionDocumentType.SelectionDecision],
                    ],
                });
            }
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
        });

        it("финализира the Формуляр at submit and opens the lot with a minted Lot ID", async () => {
            // Arrange
            const { concessionId, publicationFormId } =
                await createValidatedZvPublication({ label: "ZvPublish" });
            expectSuccessResult(
                await submitConcessionForPublicationAction({ concessionId }),
            );

            // Act
            await processScheduledSubmission(publicationFormId);
            const publishedEvent = capturedPublishedEvent(publicationFormId);
            await PublicationFormStatusChangedSyncConcessionPublication.handle(
                publishedEvent,
            );
            await PublicationFormPublishedOpenConcession.handle(publishedEvent);

            // Assert — the form is internally published with no counterparty,
            // and the lot genuinely goes public.
            const form = await prisma.publicationForm.findUnique({
                where: { id: publicationFormId },
            });
            expect(form?.status).toBe(PublicationFormStatus.Published);
            const submission =
                await prisma.publicationFormSubmission.findFirstOrThrow({
                    where: { publicationFormId },
                    orderBy: { attempt: "desc" },
                });
            expect(submission.status).toBe("published");
            expect(submission.externalId).not.toBeNull();
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Open);
            expect(concession?.publicationNumber).toMatch(zvLotIdPattern);
        });

        // The grantor, the organ title and the ownership type bind from the
        // creating concedent organization, the municipality and the contact
        // block are the concedent profile's, and the subject is the statute's
        // own wording — the officer states none of them
        // (docs/adr/forms/zv-open-concession-lot.md §1, §2.2).
        it("derives the grantor block from the concedent and seeds the statutory subject", async () => {
            // Arrange
            const { publicationFormId, organizationName, concedentName } =
                await createZvPublication({ label: "ZvSeeded" });

            // Act
            const form = await prisma.publicationForm.findUniqueOrThrow({
                where: { id: publicationFormId },
                select: { answers: true },
            });

            // Assert — a municipal concedent's own name is the organ title:
            // the register already names the authority as the mayor.
            const values = (
                form.answers as { readonly values: Record<string, unknown> }
            ).values;
            expect(values[answerKey("grantor")]).toBe("municipalCouncil");
            expect(values[answerKey("waterResourceOwnershipType")]).toBe(
                "publicMunicipalProperty",
            );
            expect(values[answerKey("contractSigningAuthority.title")]).toBe(
                concedentName,
            );
            expect(values[answerKey("grantor.municipality")]).toBe(
                organizationName,
            );
            expect(values[answerKey("concessionSubject")]).toBe(
                "добив на минерална вода",
            );
        });
    });
});
