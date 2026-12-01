import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
} from "@/building-blocks/publication-forms-shared";
import { expectSuccessResult } from "@/tests/default-assertions";
import { capturedDomainEvents } from "@/tests/integration/context";
import { completeAnswers } from "@/tests/integration/publication-form-answers";

import {
    attachConcessionDocument,
    buildConcessionBasicDataInput,
    readConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { createConcessionAmendmentAction } from "../../../concession/application/create-concession-amendment/create-concession-amendment.action";
import { getConcessionAmendmentView } from "../../../concession/application/get-concession-amendment-view/get-concession-amendment-view";
import { publishConcessionAmendment } from "../../../concession/application/publish-concession-amendment/publish-concession-amendment";
import { updateConcessionBasicDataAction } from "../../../concession/application/update-concession-basic-data/update-concession-basic-data.action";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { concessionReadOnlyRepository } from "../../../concession/infrastructure/concession-read-only-repository";
import { concessionRepository } from "../../../concession/infrastructure/concession-repository";
import { ConcessionDocumentType } from "../../../concession-documents/domain/concession-document-type";
import { confirmConcessionGazettePublicationAction } from "../../application/confirm-concession-gazette-publication/confirm-concession-gazette-publication.action";
import { createConcessionAmendmentNotice } from "../../application/create-concession-amendment-notice/create-concession-amendment-notice";
import { PublicationFormPublishedApplyConcessionAmendment } from "../../application/domain-event-handlers/publication-form-published-apply-concession-amendment";
import { getConcessionAwaitingGazetteConfirmation } from "../../application/get-concession-awaiting-gazette-confirmation/get-concession-awaiting-gazette-confirmation";
import { getConcessionDeferredStateGazetteIssues } from "../../application/get-concession-deferred-state-gazette-issues/get-concession-deferred-state-gazette-issues";
import { getConcessionPublicationView } from "../../application/get-concession-publication/get-concession-publication";
import { publishConcessionWithoutStateGazetteIssueAction } from "../../application/publish-concession-without-state-gazette-issue/publish-concession-without-state-gazette-issue.action";
import { saveConcessionPublicationDraftAction } from "../../application/save-concession-publication-draft/save-concession-publication-draft.action";
import { validateConcessionPublicationDraftAction } from "../../application/validate-concession-publication-draft/validate-concession-publication-draft.action";
import { withdrawConcessionPublicationAction } from "../../application/withdraw-concession-publication/withdraw-concession-publication.action";
import { concessionPublicationTestingRepository } from "./concession-publication-testing-repository";
import {
    openZkConcession,
    processScheduledSubmission,
    stateGazetteIssue,
} from "./zk-gazette-publication-fixture";

const noticeAuthorEmail = "notice.author@example.com";

interface SubmittedZkAmendment {
    readonly concessionId: string;
    readonly concedentOrganizationId: string;
    readonly amendmentId: string;
    readonly concessionPublicationId: string;
    readonly publicationFormId: string;
    readonly originalValueEur: number | null;
    readonly amendedValueEur: number;
    readonly awaitsGazetteConfirmation: boolean;
}

async function loadRequiredConcession(concessionId: string) {
    const concession = await concessionRepository.findById(concessionId);
    if (!concession) {
        throw new Error(`Expected concession ${concessionId} to exist.`);
    }

    return concession;
}

// A below-threshold ЗК concession in force whose amendment has changed its
// contract value and been published on the national form, with the scheduled
// hand-over processed — the state in which the officer, and nobody else, owes
// the next step.
async function createSubmittedZkAmendment(
    namePrefix: string,
): Promise<SubmittedZkAmendment> {
    const { concessionId } = await openZkConcession(namePrefix);
    const original = await loadRequiredConcession(concessionId);

    const amendmentResult = await createConcessionAmendmentAction({
        concessionId,
    });
    expectSuccessResult(amendmentResult);
    const { amendmentId } = amendmentResult.value;

    const amendedValueEur = 3_250_000;
    expectSuccessResult(
        await updateConcessionBasicDataAction(
            buildConcessionBasicDataInput(await readConcession(amendmentId), {
                contractValueEur: amendedValueEur,
            }),
        ),
    );

    await attachConcessionDocument({
        concessionId: amendmentId,
        law: ConcessionLaw.Zk,
        type: ConcessionDocumentType.AmendmentAgreement,
    });

    const created = await createConcessionAmendmentNotice({
        concession: await loadRequiredConcession(amendmentId),
    });
    expectSuccessResult(created);
    const { concessionPublicationId, publicationFormId } = created.value;

    const view = await getConcessionPublicationView(
        amendmentId,
        concessionPublicationId,
    );
    expectSuccessResult(view);
    const model = view.value.publication?.model;
    if (!model) {
        throw new Error("Expected the amendment notice to be rendered.");
    }
    expectSuccessResult(
        await saveConcessionPublicationDraftAction({
            concessionPublicationId,
            answers: completeAnswers(model.schema, model.answers),
        }),
    );
    const validation = await validateConcessionPublicationDraftAction({
        concessionPublicationId,
    });
    expectSuccessResult(validation);
    expect(validation.value.passed).toBe(true);

    const publishResult = await publishConcessionAmendment({
        concession: await loadRequiredConcession(amendmentId),
        noticeAuthorEmail,
    });
    expectSuccessResult(publishResult);
    if (publishResult.value.outcome !== "submitted") {
        throw new Error("Expected the publish to schedule a submission.");
    }

    await processScheduledSubmission(publicationFormId);

    return {
        concessionId,
        concedentOrganizationId: original.concedentOrganizationId,
        amendmentId,
        concessionPublicationId,
        publicationFormId,
        originalValueEur: original.contractValueEur,
        amendedValueEur,
        awaitsGazetteConfirmation:
            publishResult.value.awaitsGazetteConfirmation,
    };
}

// Apply-back is the published event's work; the worker would deliver it, so
// the test delivers it too.
async function deliverApplyBack(publicationFormId: string): Promise<void> {
    const publishedEvent = capturedDomainEvents.find(
        (event) =>
            event.type === PublicationFormStatusChangedEvent.type &&
            event.payload.publicationFormId === publicationFormId &&
            event.payload.status === PublicationFormStatus.Published,
    );
    if (!publishedEvent) {
        throw new Error("Expected a published status-changed event.");
    }

    await PublicationFormPublishedApplyConcessionAmendment.handle(
        publishedEvent as unknown as PublicationFormStatusChangedEvent,
    );
}

describe("publishing a ЗК amendment on the national form", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        // A ЗК amendment's national notice is announced in Държавен вестник, so
        // the hand-over must not publish it: nothing may merge into the live
        // concession until the officer reports the issue — on the amendment,
        // which therefore has to stay reachable from the original and the
        // listing.
        it("parks the notice at Submitted with the amendment still its own reachable copy", async () => {
            // Arrange
            const namePrefix = "ZkAmendmentParks";

            // Act
            const {
                concessionId,
                concedentOrganizationId,
                amendmentId,
                concessionPublicationId,
                publicationFormId,
                originalValueEur,
                awaitsGazetteConfirmation,
            } = await createSubmittedZkAmendment(namePrefix);

            // Assert
            expect(awaitsGazetteConfirmation).toBe(true);

            const form = await prisma.publicationForm.findUniqueOrThrow({
                where: { id: publicationFormId },
                select: { status: true },
            });
            expect(form.status).toBe(PublicationFormStatus.Submitted);

            const amendment = await loadRequiredConcession(amendmentId);
            expect(amendment.status).toBe(ConcessionStatus.PendingPublication);
            expect(
                await getConcessionAwaitingGazetteConfirmation(amendment),
            ).toEqual({ concessionPublicationId, isSubmitted: true });

            const original = await loadRequiredConcession(concessionId);
            expect(original.contractValueEur).toBe(originalValueEur);

            const amendmentView =
                await getConcessionAmendmentView(concessionId);
            expect(amendmentView).toMatchObject({
                kind: "original",
                existingAmendmentId: amendmentId,
                existingAmendmentIsPendingPublication: false,
            });

            const page = await concessionReadOnlyRepository.findAll({
                page: 1,
                pageSize: 25,
                order: "asc",
                concedentOrganizationId,
            });
            const row = page.items.find((item) => item.id === concessionId);
            expect(row?.isAmendmentAwaitingGazetteConfirmation).toBe(true);
        });

        it("records the issue on confirmation and applies the amendment back", async () => {
            // Arrange
            const {
                concessionId,
                amendmentId,
                concessionPublicationId,
                publicationFormId,
                amendedValueEur,
            } = await createSubmittedZkAmendment("ZkAmendmentConfirm");

            // Act
            const result = await confirmConcessionGazettePublicationAction({
                concessionPublicationId,
                stateGazetteIssueNumber: stateGazetteIssue.number,
                stateGazetteIssueDate: stateGazetteIssue.date,
            });

            // Assert
            expectSuccessResult(result);
            await deliverApplyBack(publicationFormId);

            const form = await prisma.publicationForm.findUniqueOrThrow({
                where: { id: publicationFormId },
                select: { status: true },
            });
            expect(form.status).toBe(PublicationFormStatus.Published);

            const merged = await loadRequiredConcession(concessionId);
            expect(merged.contractValueEur).toBe(amendedValueEur);

            const movedNotice =
                await prisma.concessionPublication.findUniqueOrThrow({
                    where: { id: concessionPublicationId },
                    select: {
                        concessionId: true,
                        stateGazetteIssueNumber: true,
                        stateGazetteIssueDate: true,
                    },
                });
            expect(movedNotice).toEqual({
                concessionId,
                stateGazetteIssueNumber: stateGazetteIssue.number,
                stateGazetteIssueDate: stateGazetteIssue.date,
            });
            expect(await concessionRepository.findById(amendmentId)).toBeNull();
        });

        it("applies the amendment back when published without its issue and lists the moved notice on the original", async () => {
            // Arrange
            const {
                concessionId,
                amendmentId,
                concessionPublicationId,
                publicationFormId,
                amendedValueEur,
            } = await createSubmittedZkAmendment("ZkAmendmentNoGazette");

            // Act
            const result =
                await publishConcessionWithoutStateGazetteIssueAction({
                    concessionPublicationId,
                });

            // Assert
            expectSuccessResult(result);
            await deliverApplyBack(publicationFormId);

            const merged = await loadRequiredConcession(concessionId);
            expect(merged.contractValueEur).toBe(amendedValueEur);
            expect(await concessionRepository.findById(amendmentId)).toBeNull();

            const movedNotice =
                await concessionPublicationTestingRepository.findStateGazetteById(
                    concessionPublicationId,
                );
            expect(movedNotice?.concessionId).toBe(concessionId);
            expect(movedNotice?.stateGazetteIssueNumber).toBeNull();
            expect(
                await getConcessionDeferredStateGazetteIssues(concessionId),
            ).toEqual([
                {
                    concessionPublicationId,
                    isAmendmentNotice: true,
                    publicationNumber: movedNotice?.publicationNumber,
                    deferredAt: movedNotice?.stateGazetteIssueDeferredAt,
                },
            ]);
        });

        // The window between submitting and the Gazette issue is where a
        // mistake can still be pulled back, with nothing merged yet.
        it("returns the amendment to Draft on withdrawal and leaves the original untouched", async () => {
            // Arrange
            const {
                concessionId,
                amendmentId,
                concessionPublicationId,
                publicationFormId,
                originalValueEur,
                amendedValueEur,
            } = await createSubmittedZkAmendment("ZkAmendmentWithdraw");

            // Act
            const result = await withdrawConcessionPublicationAction({
                concessionPublicationId,
            });

            // Assert
            expectSuccessResult(result);

            const form = await prisma.publicationForm.findUniqueOrThrow({
                where: { id: publicationFormId },
                select: { status: true },
            });
            expect(form.status).toBe(PublicationFormStatus.ReadyToSubmit);

            const amendment = await loadRequiredConcession(amendmentId);
            expect(amendment.status).toBe(ConcessionStatus.Draft);
            expect(amendment.contractValueEur).toBe(amendedValueEur);

            const original = await loadRequiredConcession(concessionId);
            expect(original.contractValueEur).toBe(originalValueEur);
        });
    });
});
