import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    PublicationFormStatus,
    PublicationFormSubmissionStatus,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import {
    answerKey,
    BgPublicationFormKey,
    type PublicationFormAnswerKey,
} from "@/building-blocks/publication-forms-shared/domain";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    enqueueProcedureCorrigendumNoticeDocumentMock,
    enqueuePublicationFormDocumentMock,
} from "@/tests/integration/module-test-doubles";
import { fillConcedentContactDetails } from "@/tests/integration/shared-initial-data-factory";
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";
import { amendmentDecisionTestingRepository } from "../../../amendment-decision/tests/integration/amendment-decision-testing-repository";
import { getProcedure } from "../../../procedure";
import { createProcedureAmendmentAction } from "../../../procedure/application/create-procedure-amendment/create-procedure-amendment.action";
import { getProcedureAmendmentView } from "../../../procedure/application/get-procedure-amendment-view/get-procedure-amendment-view";
import { publishProcedureAmendmentAction } from "../../../procedure/application/publish-procedure-amendment/publish-procedure-amendment.action";
import { updateDraftBasicDataAction } from "../../../procedure/application/update-draft-basic-data/update-draft-basic-data.action";
import { ConcessionSubjectType } from "../../../procedure/domain/concession-subject-type";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { procedureReadOnlyRepository } from "../../../procedure/infrastructure/procedure-read-only-repository";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { confirmProcedureGazettePublicationAction } from "../../application/confirm-procedure-gazette-publication/confirm-procedure-gazette-publication.action";
import { createProcedureCorrigendumAction } from "../../application/create-procedure-corrigendum/create-procedure-corrigendum.action";
import { PublicationFormPublishedApplyProcedureAmendment } from "../../application/domain-event-handlers/publication-form-published-apply-procedure-amendment";
import { PublicationFormPublishedOpenProcedureSubmission } from "../../application/domain-event-handlers/publication-form-published-open-procedure-submission";
import { PublicationFormPublishedStoreNoticeDocument } from "../../application/domain-event-handlers/publication-form-published-store-notice-document";
import { PublicationFormStatusChangedSyncProcedurePublication } from "../../application/domain-event-handlers/publication-form-status-changed-sync-procedure-publication";
import { exportProcedurePublicationPdfAction } from "../../application/export-procedure-publication-pdf/export-procedure-publication-pdf.action";
import { getProcedureDeferredStateGazetteIssues } from "../../application/get-procedure-deferred-state-gazette-issues/get-procedure-deferred-state-gazette-issues";
import { getProcedurePublicationList } from "../../application/get-procedure-publication-list/get-procedure-publication-list";
import { getPublicPublicationDocumentDownloadUrl } from "../../application/get-public-publication-document-download-url/get-public-publication-document-download-url";
import { buildPublishedProcedureCorrigendumNotice } from "../../application/procedure-corrigendum-notice/build-procedure-corrigendum-notice";
import { storeProcedureCorrigendumNoticeDocument } from "../../application/procedure-corrigendum-notice/procedure-corrigendum-notice-document";
import { publishProcedureWithoutStateGazetteIssueAction } from "../../application/publish-procedure-without-state-gazette-issue/publish-procedure-without-state-gazette-issue.action";
import { saveProcedurePublicationDraftAction } from "../../application/save-procedure-publication-draft/save-procedure-publication-draft.action";
import { validateProcedurePublicationDraftAction } from "../../application/validate-procedure-publication-draft/validate-procedure-publication-draft.action";
import { withdrawProcedurePublicationAction } from "../../application/withdraw-procedure-publication/withdraw-procedure-publication.action";
import { ProcedurePublicationDocumentVariant } from "../../domain/procedure-publication-document-variant";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { ProcedurePublicationStatus } from "../../domain/procedure-publication-status";
import { procedurePublicationReadOnlyRepository } from "../../infrastructure/procedure-publication-read-only-repository";
import {
    type BelowThresholdPublication,
    capturedStatusChangedEvent,
    createValidatedPublication,
    mintedPublicationNumberPattern,
    openPublishedProcedure,
    processScheduledSubmission,
    stateGazetteIssue,
    uuidV4Pattern,
} from "./bgp001-publication-fixture";
import { procedurePublicationTestingRepository } from "./procedure-publication-testing-repository";

const changeReferenceKey = answerKey("change.correctedNoticeVersionIdentifier");
const concessionNameKey = answerKey("concessionName");
const approvalDecisionNumberKey = answerKey("approvalDecision.number");
const approvalDecisionDateKey = answerKey("approvalDecision.date");
const grantorEmailKey = answerKey("grantor.email");
const concessionSubjectTypeKey = answerKey("concessionSubject.type");
const legacyUseSubjectTypeCode = "legacyUseZk2018";

interface OpenBgAmendment extends BelowThresholdPublication {
    readonly amendmentId: string;
}

// Drives a below-threshold procedure to a published notice and opens an
// amendment of it with its decision signed — the state a corrigendum starts from.
async function openBgAmendment(): Promise<OpenBgAmendment> {
    const publication = await openPublishedProcedure();
    const amendmentResult = await createProcedureAmendmentAction({
        procedureId: publication.procedureId,
    });
    expectSuccessResult(amendmentResult);
    const { amendmentId } = amendmentResult.value;
    await amendmentDecisionTestingRepository.markSigned(amendmentId);

    return { ...publication, amendmentId };
}

async function createBgCorrigendum(amendmentId: string): Promise<{
    readonly corrigendumPublicationId: string;
    readonly corrigendumPublicationFormId: string;
}> {
    const result = await createProcedureCorrigendumAction({
        procedureId: amendmentId,
    });
    expectSuccessResult(result);
    const link = await procedurePublicationTestingRepository.findLinkById(
        result.value.procedurePublicationId,
    );
    if (!link) {
        throw new Error("Expected the corrigendum link to exist.");
    }

    return {
        corrigendumPublicationId: result.value.procedurePublicationId,
        corrigendumPublicationFormId: link.publicationFormId,
    };
}

// Publishes an amendment's Bulgarian corrigendum and runs the published-event
// reactions the worker runs in production. There is no counterparty to poll, but
// the corrigendum is announced in Държавен вестник as the notice it corrects is,
// so the hand-over parks it at Submitted and the officer's confirmation of the
// issue is what publishes it.
async function publishBgCorrigendum(
    amendmentId: string,
    corrigendumPublicationId: string,
    corrigendumPublicationFormId: string,
): Promise<void> {
    const validationResult = await validateProcedurePublicationDraftAction({
        procedurePublicationId: corrigendumPublicationId,
    });
    expectSuccessResult(validationResult);
    expect(validationResult.value.passed).toBe(true);

    const publishResult = await publishProcedureAmendmentAction({
        procedureId: amendmentId,
    });
    expectSuccessResult(publishResult);
    if (publishResult.value.outcome !== "submitted") {
        throw new Error(
            `Expected the amendment publish to submit, got ${publishResult.value.outcome}.`,
        );
    }

    await processScheduledSubmission(corrigendumPublicationFormId);

    const confirmResult = await confirmProcedureGazettePublicationAction({
        procedurePublicationId: corrigendumPublicationId,
        stateGazetteIssueNumber: stateGazetteIssue.number,
        stateGazetteIssueDate: stateGazetteIssue.date,
    });
    expectSuccessResult(confirmResult);

    const publishedEvent = capturedStatusChangedEvent(
        corrigendumPublicationFormId,
        PublicationFormStatus.Published,
    );
    await PublicationFormStatusChangedSyncProcedurePublication.handle(
        publishedEvent,
    );
    await PublicationFormPublishedOpenProcedureSubmission.handle(
        publishedEvent,
    );
    await PublicationFormPublishedApplyProcedureAmendment.handle(
        publishedEvent,
    );
}

describe("createProcedureCorrigendumAction for a bg:bgp001 notice", () => {
    describe("success", () => {
        it("creates a corrigendum at the notice's own form key, carrying every answer forward and referencing the notice's stamped identifier", async () => {
            // Arrange
            const {
                amendmentId,
                procedurePublicationId,
                publicationFormId,
                concedentId,
            } = await openBgAmendment();
            const noticeLink =
                await procedurePublicationTestingRepository.findLinkById(
                    procedurePublicationId,
                );
            const noticeAnswers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    publicationFormId,
                );
            if (!noticeLink?.noticeIdentifier || !noticeAnswers) {
                throw new Error(
                    "Expected the published notice to carry a stamped identity and answers.",
                );
            }
            const renamedConcession = uniqueName("Преименувана концесия");
            const updatedEmail = uniqueEmail("bgp001-corrigendum-concedent");
            const renameResult = await updateDraftBasicDataAction({
                procedureId: amendmentId,
                concessionName: renamedConcession,
            });
            expectSuccessResult(renameResult);
            await fillConcedentContactDetails(concedentId, {
                email: updatedEmail,
            });

            // Act
            const result = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });

            // Assert
            expectSuccessResult(result);
            const corrigendumLink =
                await procedurePublicationTestingRepository.findLinkById(
                    result.value.procedurePublicationId,
                );
            expect(corrigendumLink?.kind).toBe(
                ProcedurePublicationKind.Corrigendum,
            );
            expect(corrigendumLink?.formKey).toBe(
                BgPublicationFormKey.ProcedureOpeningNotice,
            );
            expect(corrigendumLink?.procedureId).toBe(amendmentId);
            expect(corrigendumLink?.correctsPublicationId).toBe(
                procedurePublicationId,
            );
            const corrigendumAnswers = corrigendumLink
                ? await procedurePublicationTestingRepository.findFormAnswers(
                      corrigendumLink.publicationFormId,
                  )
                : null;
            // Every answer of the notice carried forward...
            const carriedForwardKeys = (
                Object.keys(noticeAnswers.values) as PublicationFormAnswerKey[]
            ).filter(
                (key) =>
                    key !== concessionNameKey &&
                    key !== grantorEmailKey &&
                    key !== changeReferenceKey,
            );
            for (const key of carriedForwardKeys) {
                expect(corrigendumAnswers?.values[key]).toEqual(
                    noticeAnswers.values[key],
                );
            }
            // ...the hidden change block references the notice's stamped
            // identifier...
            expect(corrigendumAnswers?.values[changeReferenceKey]).toBe(
                `${noticeLink.noticeIdentifier}-01`,
            );
            // ...and what may have changed since was re-synced on top.
            expect(corrigendumAnswers?.values[concessionNameKey]).toBe(
                renamedConcession,
            );
            expect(corrigendumAnswers?.values[grantorEmailKey]).toBe(
                updatedEmail,
            );
        });

        it("applies the amendment back and stamps the corrigendum's own identifier once it publishes", async () => {
            // Arrange
            const { amendmentId, procedureId } = await openBgAmendment();
            const renamedConcession = uniqueName("Приложена концесия");
            const updateResult = await updateDraftBasicDataAction({
                procedureId: amendmentId,
                concessionName: renamedConcession,
            });
            expectSuccessResult(updateResult);
            const { corrigendumPublicationId, corrigendumPublicationFormId } =
                await createBgCorrigendum(amendmentId);

            // Act
            await publishBgCorrigendum(
                amendmentId,
                corrigendumPublicationId,
                corrigendumPublicationFormId,
            );

            // Assert
            const corrigendumLink =
                await procedurePublicationTestingRepository.findLinkById(
                    corrigendumPublicationId,
                );
            expect(corrigendumLink?.status).toBe(
                PublicationFormStatus.Published,
            );
            // The published corrigendum moved onto the original's permanent
            // history, and carries an identity of its own.
            expect(corrigendumLink?.procedureId).toBe(procedureId);
            expect(corrigendumLink?.noticeIdentifier).toMatch(uuidV4Pattern);
            expect(corrigendumLink?.publicationNumber).toMatch(
                mintedPublicationNumberPattern,
            );
            // The amendment's change set is now the live procedure's, and the
            // amendment itself is gone.
            const original =
                await procedureTestingRepository.findById(procedureId);
            expect(original?.concessionName).toBe(renamedConcession);
            const amendment =
                await procedureTestingRepository.findById(amendmentId);
            expect(amendment).toBeNull();
        });

        // Every notice published before the link row carried a stamp is in this
        // shape, including the ones the 20260819131337 backfill gave an identifier
        // to: the reference has to be read off the published submission instead.
        it("references a notice whose identity lives only on its published submission", async () => {
            // Arrange
            const { amendmentId, procedurePublicationId, publicationFormId } =
                await openBgAmendment();
            await procedurePublicationTestingRepository.clearPublishedNoticeIdentity(
                procedurePublicationId,
            );
            const submissionReference =
                await publicationFormService.getPublishedNoticeReference(
                    publicationFormId,
                );
            if (!submissionReference) {
                throw new Error(
                    "Expected the published submission to carry a notice reference.",
                );
            }

            // Act
            const result = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });

            // Assert
            expectSuccessResult(result);
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    result.value.procedurePublicationId,
                );
            const answers = link
                ? await procedurePublicationTestingRepository.findFormAnswers(
                      link.publicationFormId,
                  )
                : null;
            expect(answers?.values[changeReferenceKey]).toBe(
                `${submissionReference.noticeIdentifier}-01`,
            );
        });

        it("chains a second corrigendum off the first rather than off the notice", async () => {
            // Arrange
            const { amendmentId, procedureId, procedurePublicationId } =
                await openBgAmendment();
            const first = await createBgCorrigendum(amendmentId);
            await publishBgCorrigendum(
                amendmentId,
                first.corrigendumPublicationId,
                first.corrigendumPublicationFormId,
            );
            const firstLink =
                await procedurePublicationTestingRepository.findLinkById(
                    first.corrigendumPublicationId,
                );
            if (!firstLink?.noticeIdentifier) {
                throw new Error(
                    "Expected the first corrigendum to carry a stamped identity.",
                );
            }
            const secondAmendmentResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(secondAmendmentResult);

            // Act
            const result = await createProcedureCorrigendumAction({
                procedureId: secondAmendmentResult.value.amendmentId,
            });

            // Assert
            expectSuccessResult(result);
            const secondLink =
                await procedurePublicationTestingRepository.findLinkById(
                    result.value.procedurePublicationId,
                );
            expect(secondLink?.correctsPublicationId).toBe(
                first.corrigendumPublicationId,
            );
            expect(secondLink?.correctsPublicationId).not.toBe(
                procedurePublicationId,
            );
            const secondAnswers = secondLink
                ? await procedurePublicationTestingRepository.findFormAnswers(
                      secondLink.publicationFormId,
                  )
                : null;
            expect(secondAnswers?.values[changeReferenceKey]).toBe(
                `${firstLink.noticeIdentifier}-01`,
            );
        });
    });

    describe("failure", () => {
        it("refuses a corrigendum for a notice family whose provider supports none", async () => {
            // Arrange
            const { procedureId, procedurePublicationId } =
                await openPublishedProcedure();
            await procedurePublicationTestingRepository.setLinkFormKey(
                procedurePublicationId,
                BgPublicationFormKey.ZkConcessionAwardNotice,
            );
            const amendmentResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(amendmentResult);
            const { amendmentId } = amendmentResult.value;

            // Act
            const result = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.corrigendumNotSupportedForNotice,
            );
            const list = await getProcedurePublicationList(amendmentId);
            expectSuccessResult(list);
            expect(list.value.canCreateCorrigendum).toBe(false);
        });

        // The notice is published, so the affordance is offered; what it lacks is
        // an identity to reference, which is a different fault and says so.
        it("refuses a corrigendum for a published notice that carries no identifier", async () => {
            // Arrange
            const { amendmentId, procedurePublicationId } =
                await openBgAmendment();
            await procedurePublicationTestingRepository.clearPublishedNoticeIdentity(
                procedurePublicationId,
                { alsoClearSubmission: true },
            );

            // Act
            const result = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.corrigendumRequiresNoticeIdentity,
            );
        });

        it("refuses a corrigendum while the notice's publication is not published", async () => {
            // Arrange
            const { procedureId } = await createValidatedPublication();
            // Opens the procedure without its notice ever going public, so the
            // amendment exists while the register holds no published publication
            // to correct.
            await procedureTestingRepository.setStatusAndSubmissionDeadline(
                procedureId,
                ProcedureStatus.Open,
                new Date(Date.now() + 120 * 24 * 60 * 60 * 1000),
            );
            const amendmentResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(amendmentResult);

            // Act
            const result = await createProcedureCorrigendumAction({
                procedureId: amendmentResult.value.amendmentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.corrigendumRequiresPublishedNotice,
            );
        });
    });
});

describe("saveProcedurePublicationDraftAction for a bg:bgp001 corrigendum", () => {
    describe("success", () => {
        it("re-applies the corrected reference a save tried to rewrite", async () => {
            // Arrange
            const { amendmentId, procedurePublicationId } =
                await openBgAmendment();
            const noticeLink =
                await procedurePublicationTestingRepository.findLinkById(
                    procedurePublicationId,
                );
            const { corrigendumPublicationId, corrigendumPublicationFormId } =
                await createBgCorrigendum(amendmentId);
            const currentAnswers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    corrigendumPublicationFormId,
                );
            if (!currentAnswers) {
                throw new Error("Expected the corrigendum to have answers.");
            }

            // Act
            const saveResult = await saveProcedurePublicationDraftAction({
                procedurePublicationId: corrigendumPublicationId,
                answers: {
                    ...currentAnswers,
                    values: {
                        ...currentAnswers.values,
                        [changeReferenceKey]: "someone-elses-notice-01",
                    },
                },
            });

            // Assert
            expectSuccessResult(saveResult);
            const savedAnswers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    corrigendumPublicationFormId,
                );
            expect(savedAnswers?.values[changeReferenceKey]).toBe(
                `${noticeLink?.noticeIdentifier}-01`,
            );
        });
    });
});

describe("getProcedurePublicationList for a bg:bgp001 amendment", () => {
    describe("success", () => {
        it("offers the corrigendum affordance and titles the notice as the national opening notice", async () => {
            // Arrange
            const { amendmentId } = await openBgAmendment();

            // Act
            const list = await getProcedurePublicationList(amendmentId);

            // Assert
            expectSuccessResult(list);
            expect(list.value.canCreateCorrigendum).toBe(true);
            expect(list.value.publications[0]?.formTitleKeyword).toBe(
                str.procedures.publication.formNames.bgp001,
            );
        });

        it("titles the corrigendum as a correction and states which publication it corrects", async () => {
            // Arrange
            const { amendmentId } = await openBgAmendment();
            const { corrigendumPublicationId } =
                await createBgCorrigendum(amendmentId);

            // Act
            const list = await getProcedurePublicationList(amendmentId);

            // Assert
            expectSuccessResult(list);
            expect(list.value.canCreateCorrigendum).toBe(false);
            const corrigendum = list.value.publications.find(
                (publication) =>
                    publication.procedurePublicationId ===
                    corrigendumPublicationId,
            );
            expect(corrigendum?.formTitleKeyword).toBe(
                str.procedures.publication.formNames.bgp001CorrigendumNotice,
            );
            expect(
                list.value.publications.filter(
                    (publication) =>
                        publication.procedurePublicationId ===
                        corrigendumPublicationId,
                ),
            ).toHaveLength(1);
            expect(corrigendum?.hasConsolidatedVersion).toBe(true);
            expect(corrigendum?.correctedPublicationPublishedAt).not.toBeNull();
        });
    });
});

describe("publishProcedureAmendmentAction for a bg:bgp001 corrigendum", () => {
    describe("success", () => {
        // The opening notice parks at Submitted and waits for the officer who
        // reports the Държавен вестник issue that carried it, and its correction
        // is announced in the Gazette the same way — so the corrigendum parks
        // too. Processing the hand-over is no longer the publication, which is
        // what leaves a window in which the amendment has not yet been applied.
        it("parks the corrigendum at Submitted once its scheduled submission is processed", async () => {
            // Arrange
            const { amendmentId, procedureId, organizationId } =
                await openBgAmendment();
            const { corrigendumPublicationId, corrigendumPublicationFormId } =
                await createBgCorrigendum(amendmentId);
            const validationResult =
                await validateProcedurePublicationDraftAction({
                    procedurePublicationId: corrigendumPublicationId,
                });
            expectSuccessResult(validationResult);
            const publishResult = await publishProcedureAmendmentAction({
                procedureId: amendmentId,
            });
            expectSuccessResult(publishResult);

            // Act
            await processScheduledSubmission(corrigendumPublicationFormId);

            // Assert
            // The outcome says the corrigendum is waiting, which is what keeps
            // the operator on the amendment to finish the step instead of
            // redirecting them to an original nothing has merged into yet.
            if (publishResult.value.outcome !== "submitted") {
                throw new Error("Expected the amendment publish to submit.");
            }
            expect(publishResult.value.awaitsGazetteConfirmation).toBe(true);
            const form =
                await procedurePublicationTestingRepository.findFormById(
                    corrigendumPublicationFormId,
                );
            expect(form?.status).toBe(PublicationFormStatus.Submitted);
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    corrigendumPublicationId,
                );
            expect(link?.stateGazetteIssueNumber).toBeNull();
            expect(link?.stateGazetteIssueDate).toBeNull();
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    corrigendumPublicationFormId,
                );
            expect(submission?.status).toBe(
                PublicationFormSubmissionStatus.Submitted,
            );
            // The amendment is still its own editable copy: nothing has been
            // merged back while the Gazette issue is outstanding.
            const amendment =
                await procedureTestingRepository.findById(amendmentId);
            expect(amendment).not.toBeNull();
            // ...and the original still links to it. The officer reports the
            // issue on the amendment, so locking it away behind "applying"
            // would strand the publication it is waiting on.
            const amendmentView = await getProcedureAmendmentView(procedureId);
            expect(amendmentView).toMatchObject({
                kind: "original",
                existingAmendmentId: amendmentId,
                existingAmendmentIsPendingPublication: false,
            });
            // The procedures listing is its own query, so it carries the same
            // fact separately: the row keeps its draft badge and its Go-to
            // action stays enabled.
            const listing = await procedureReadOnlyRepository.findAll({
                page: 1,
                pageSize: 50,
                order: "asc",
                concedentOrganizationId: organizationId,
            });
            const listedOriginal = listing.items.find(
                (item) => item.id === procedureId,
            );
            expect(listedOriginal?.amendmentId).toBe(amendmentId);
            expect(listedOriginal?.isAmendmentAwaitingGazetteConfirmation).toBe(
                true,
            );
        });

        // The confirmation is the publication, and the whole point of the wait:
        // the officer reports the issue, the corrigendum publishes, and only
        // then is the amendment merged into the live procedure.
        it("records the issue, publishes the corrigendum and applies the amendment back", async () => {
            // Arrange
            const { amendmentId, procedureId } = await openBgAmendment();
            const renamedConcession = uniqueName("Обнародвана концесия");
            const renameResult = await updateDraftBasicDataAction({
                procedureId: amendmentId,
                concessionName: renamedConcession,
            });
            expectSuccessResult(renameResult);
            const { corrigendumPublicationId, corrigendumPublicationFormId } =
                await createBgCorrigendum(amendmentId);
            const validationResult =
                await validateProcedurePublicationDraftAction({
                    procedurePublicationId: corrigendumPublicationId,
                });
            expectSuccessResult(validationResult);
            const publishResult = await publishProcedureAmendmentAction({
                procedureId: amendmentId,
            });
            expectSuccessResult(publishResult);
            await processScheduledSubmission(corrigendumPublicationFormId);

            // Act
            const confirmResult =
                await confirmProcedureGazettePublicationAction({
                    procedurePublicationId: corrigendumPublicationId,
                    stateGazetteIssueNumber: stateGazetteIssue.number,
                    stateGazetteIssueDate: stateGazetteIssue.date,
                });

            // Assert
            expectSuccessResult(confirmResult);
            const publishedEvent = capturedStatusChangedEvent(
                corrigendumPublicationFormId,
                PublicationFormStatus.Published,
            );
            await PublicationFormStatusChangedSyncProcedurePublication.handle(
                publishedEvent,
            );
            await PublicationFormPublishedApplyProcedureAmendment.handle(
                publishedEvent,
            );
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    corrigendumPublicationId,
                );
            expect(link?.status).toBe(ProcedurePublicationStatus.Published);
            expect(link?.stateGazetteIssueNumber).toBe(
                stateGazetteIssue.number,
            );
            expect(link?.stateGazetteIssueDate).toEqual(stateGazetteIssue.date);
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    corrigendumPublicationFormId,
                );
            expect(submission?.status).toBe(
                PublicationFormSubmissionStatus.Published,
            );
            // The confirmation is what merged the amendment away.
            const original =
                await procedureTestingRepository.findById(procedureId);
            expect(original?.concessionName).toBe(renamedConcession);
            const amendment =
                await procedureTestingRepository.findById(amendmentId);
            expect(amendment).toBeNull();
        });

        it("applies the amendment back when the corrigendum is published without its issue and lists it on the original", async () => {
            // Arrange
            const { amendmentId, procedureId } = await openBgAmendment();
            const renamedConcession = uniqueName("Концесия без брой на ДВ");
            expectSuccessResult(
                await updateDraftBasicDataAction({
                    procedureId: amendmentId,
                    concessionName: renamedConcession,
                }),
            );
            const { corrigendumPublicationId, corrigendumPublicationFormId } =
                await createBgCorrigendum(amendmentId);
            expectSuccessResult(
                await validateProcedurePublicationDraftAction({
                    procedurePublicationId: corrigendumPublicationId,
                }),
            );
            expectSuccessResult(
                await publishProcedureAmendmentAction({
                    procedureId: amendmentId,
                }),
            );
            await processScheduledSubmission(corrigendumPublicationFormId);

            // Act
            const result = await publishProcedureWithoutStateGazetteIssueAction(
                {
                    procedurePublicationId: corrigendumPublicationId,
                },
            );

            // Assert
            expectSuccessResult(result);
            const publishedEvent = capturedStatusChangedEvent(
                corrigendumPublicationFormId,
                PublicationFormStatus.Published,
            );
            await PublicationFormStatusChangedSyncProcedurePublication.handle(
                publishedEvent,
            );
            await PublicationFormPublishedApplyProcedureAmendment.handle(
                publishedEvent,
            );
            const original =
                await procedureTestingRepository.findById(procedureId);
            expect(original?.concessionName).toBe(renamedConcession);
            expect(
                await procedureTestingRepository.findById(amendmentId),
            ).toBeNull();
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    corrigendumPublicationId,
                );
            expect(link?.procedureId).toBe(procedureId);
            expect(link?.stateGazetteIssueNumber).toBeNull();
            expect(
                await getProcedureDeferredStateGazetteIssues(procedureId),
            ).toEqual([
                {
                    procedurePublicationId: corrigendumPublicationId,
                    isCorrigendum: true,
                    publicationNumber: link?.publicationNumber,
                    deferredAt: link?.stateGazetteIssueDeferredAt,
                },
            ]);
        });
    });

    describe("failure", () => {
        it("rejects a second confirmation of the same corrigendum", async () => {
            // Arrange
            const { amendmentId } = await openBgAmendment();
            const { corrigendumPublicationId, corrigendumPublicationFormId } =
                await createBgCorrigendum(amendmentId);
            await publishBgCorrigendum(
                amendmentId,
                corrigendumPublicationId,
                corrigendumPublicationFormId,
            );

            // Act
            const result = await confirmProcedureGazettePublicationAction({
                procedurePublicationId: corrigendumPublicationId,
                stateGazetteIssueNumber: stateGazetteIssue.number,
                stateGazetteIssueDate: stateGazetteIssue.date,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

// The wait the Gazette step introduces is also what makes a mistake
// recoverable: until the issue is reported nothing has been merged, so the
// amendment can be pulled back and corrected. Before this step existed a
// corrigendum was irreversible from the moment it was submitted.
describe("withdrawProcedurePublicationAction for a bg:bgp001 corrigendum", () => {
    describe("success", () => {
        it("returns the amendment to draft with its change set intact", async () => {
            // Arrange
            const { amendmentId, procedureId } = await openBgAmendment();
            const originalBefore =
                await procedureTestingRepository.findById(procedureId);
            const renamedConcession = uniqueName("Оттеглена концесия");
            const renameResult = await updateDraftBasicDataAction({
                procedureId: amendmentId,
                concessionName: renamedConcession,
            });
            expectSuccessResult(renameResult);
            const { corrigendumPublicationId, corrigendumPublicationFormId } =
                await createBgCorrigendum(amendmentId);
            const validationResult =
                await validateProcedurePublicationDraftAction({
                    procedurePublicationId: corrigendumPublicationId,
                });
            expectSuccessResult(validationResult);
            const publishResult = await publishProcedureAmendmentAction({
                procedureId: amendmentId,
            });
            expectSuccessResult(publishResult);
            await processScheduledSubmission(corrigendumPublicationFormId);

            // Act
            const result = await withdrawProcedurePublicationAction({
                procedurePublicationId: corrigendumPublicationId,
            });

            // Assert
            expectSuccessResult(result);
            const amendment =
                await procedureTestingRepository.findById(amendmentId);
            expect(amendment?.status).toBe(ProcedureStatus.Draft);
            expect(amendment?.concessionName).toBe(renamedConcession);
            const form =
                await procedurePublicationTestingRepository.findFormById(
                    corrigendumPublicationFormId,
                );
            expect(form?.status).toBe(PublicationFormStatus.ReadyToSubmit);
            // Nothing reached the live procedure: the withdrawal is what the
            // apply-back would otherwise have raced.
            const original =
                await procedureTestingRepository.findById(procedureId);
            expect(original?.concessionName).toBe(
                originalBefore?.concessionName,
            );
        });
    });
});

// The below-threshold correction notice published beside the consolidated
// notice (docs/adr/0036-bg-procedure-corrigendum-notice-document.md).
describe("the correction notice of a bg:bgp001 corrigendum", {
    timeout: 120_000,
}, () => {
    async function publishBgAmendmentCorrigendum(): Promise<{
        readonly procedureId: string;
        readonly noticePublicationId: string;
        readonly amendmentDecisionId: string;
        readonly corrigendumPublicationId: string;
        readonly corrigendumPublicationFormId: string;
    }> {
        const { amendmentId, procedureId, procedurePublicationId } =
            await openBgAmendment();
        const decision =
            await amendmentDecisionTestingRepository.findByProcedureId(
                amendmentId,
            );
        if (!decision) {
            throw new Error("Expected the amendment to own a decision.");
        }
        const { corrigendumPublicationId, corrigendumPublicationFormId } =
            await createBgCorrigendum(amendmentId);
        await publishBgCorrigendum(
            amendmentId,
            corrigendumPublicationId,
            corrigendumPublicationFormId,
        );

        return {
            procedureId,
            noticePublicationId: procedurePublicationId,
            amendmentDecisionId: decision.id,
            corrigendumPublicationId,
            corrigendumPublicationFormId,
        };
    }

    describe("success", () => {
        it("links the decision on apply-back and schedules the correction notice beside the consolidated notice", async () => {
            // Arrange
            const {
                procedureId,
                amendmentDecisionId,
                corrigendumPublicationId,
                corrigendumPublicationFormId,
            } = await publishBgAmendmentCorrigendum();
            const publishedEvent = capturedStatusChangedEvent(
                corrigendumPublicationFormId,
                PublicationFormStatus.Published,
            );

            // Act
            await PublicationFormPublishedStoreNoticeDocument.handle(
                publishedEvent,
            );

            // Assert
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    corrigendumPublicationId,
                );
            expect(link?.procedureId).toBe(procedureId);
            expect(link?.amendmentDecisionId).toBe(amendmentDecisionId);
            expect(enqueuePublicationFormDocumentMock).toHaveBeenCalledWith({
                publicationFormId: corrigendumPublicationFormId,
                titleKeyword:
                    str.procedures.publication.formNames
                        .bgp001CorrigendumConsolidated,
            });
            expect(
                enqueueProcedureCorrigendumNoticeDocumentMock,
            ).toHaveBeenCalledWith({
                procedurePublicationId: corrigendumPublicationId,
            });
        });

        it("stores the correction notice once and serves both documents of the corrigendum", async () => {
            // Arrange
            const { corrigendumPublicationId } =
                await publishBgAmendmentCorrigendum();

            // Act
            const stored = await storeProcedureCorrigendumNoticeDocument(
                corrigendumPublicationId,
            );
            const storedAgain = await storeProcedureCorrigendumNoticeDocument(
                corrigendumPublicationId,
            );

            // Assert
            expectSuccessResult(stored);
            expectSuccessResult(storedAgain);
            expect(storedAgain.value.documentId).toBe(stored.value.documentId);
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    corrigendumPublicationId,
                );
            expect(link?.corrigendumNoticeDocumentId).toBe(
                stored.value.documentId,
            );
            const noticeExport = await exportProcedurePublicationPdfAction({
                procedurePublicationId: corrigendumPublicationId,
            });
            expectSuccessResult(noticeExport);
            expect(noticeExport.value).toMatchObject({
                kind: "stored",
                fileName: "Обявление за поправка.pdf",
            });
            const consolidatedExport =
                await exportProcedurePublicationPdfAction({
                    procedurePublicationId: corrigendumPublicationId,
                    variant: ProcedurePublicationDocumentVariant.Consolidated,
                });
            expectSuccessResult(consolidatedExport);
            expect(consolidatedExport.value.kind).toBe("stored");
            expect(consolidatedExport.value).not.toEqual(noticeExport.value);
            expectSuccessResult(
                await getPublicPublicationDocumentDownloadUrl({
                    procedurePublicationId: corrigendumPublicationId,
                }),
            );
            expectSuccessResult(
                await getPublicPublicationDocumentDownloadUrl({
                    procedurePublicationId: corrigendumPublicationId,
                    variant: ProcedurePublicationDocumentVariant.Consolidated,
                }),
            );
        });

        it("lists an earlier correction in a later one's Раздел III.3 and never the other way round", async () => {
            // Arrange
            const {
                procedureId,
                corrigendumPublicationId: firstCorrigendumId,
            } = await publishBgAmendmentCorrigendum();
            const secondAmendment = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(secondAmendment);
            const secondAmendmentId = secondAmendment.value.amendmentId;
            await amendmentDecisionTestingRepository.markSigned(
                secondAmendmentId,
            );
            const second = await createBgCorrigendum(secondAmendmentId);
            await publishBgCorrigendum(
                secondAmendmentId,
                second.corrigendumPublicationId,
                second.corrigendumPublicationFormId,
            );
            const procedure = await getProcedure(procedureId);
            if (!procedure) {
                throw new Error("Expected the original procedure.");
            }
            const [firstSource, secondSource] = await Promise.all([
                procedurePublicationReadOnlyRepository.findCorrigendumNoticeSourceById(
                    firstCorrigendumId,
                ),
                procedurePublicationReadOnlyRepository.findCorrigendumNoticeSourceById(
                    second.corrigendumPublicationId,
                ),
            ]);
            if (!firstSource || !secondSource) {
                throw new Error("Expected both corrigenda.");
            }

            // Act
            const [firstNotice, secondNotice] = await Promise.all([
                buildPublishedProcedureCorrigendumNotice({
                    procedure,
                    corrigendum: firstSource,
                    documentation: null,
                }),
                buildPublishedProcedureCorrigendumNotice({
                    procedure,
                    corrigendum: secondSource,
                    documentation: null,
                }),
            ]);

            // Assert
            expectSuccessResult(firstNotice);
            expectSuccessResult(secondNotice);
            expect(firstNotice.value.previousCorrigenda).toEqual([]);
            expect(secondNotice.value.previousCorrigenda).toEqual([
                expect.objectContaining({
                    publishedAt: firstSource.publishedAt,
                }),
            ]);
            expect(firstNotice.value.openingNotice).not.toBeNull();
            expect(secondNotice.value.registryFileNumber).toBe(
                firstNotice.value.registryFileNumber,
            );
        });

        it("lists the changes against a migrated notice and keeps its approval decision", async () => {
            // Arrange
            const publication = await openPublishedProcedure();
            const { procedureId, publicationFormId } = publication;
            await procedurePublicationTestingRepository.stampMigratedNotice({
                procedureId,
                publicationFormId,
            });
            await procedureTestingRepository.stampBasicDataEnriched(
                procedureId,
            );
            const migratedAnswers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    publicationFormId,
                );
            const importedConcessionName =
                migratedAnswers?.values[concessionNameKey];
            const approvalDecisionNumber =
                migratedAnswers?.values[approvalDecisionNumberKey];
            const approvalDecisionDate =
                migratedAnswers?.values[approvalDecisionDateKey];
            expect(approvalDecisionNumber).toBeTruthy();
            const amendmentResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(amendmentResult);
            const { amendmentId } = amendmentResult.value;
            await amendmentDecisionTestingRepository.markSigned(amendmentId);
            const renamedConcession = uniqueName("Migrated concession renamed");
            expectSuccessResult(
                await updateDraftBasicDataAction({
                    procedureId: amendmentId,
                    concessionName: renamedConcession,
                }),
            );
            const { corrigendumPublicationId, corrigendumPublicationFormId } =
                await createBgCorrigendum(amendmentId);
            const corrigendumAnswers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    corrigendumPublicationFormId,
                );
            await publishBgCorrigendum(
                amendmentId,
                corrigendumPublicationId,
                corrigendumPublicationFormId,
            );
            const [procedure, corrigendum] = await Promise.all([
                getProcedure(procedureId),
                procedurePublicationReadOnlyRepository.findCorrigendumNoticeSourceById(
                    corrigendumPublicationId,
                ),
            ]);
            if (!procedure || !corrigendum) {
                throw new Error("Expected the procedure and its corrigendum.");
            }

            // Act
            const notice = await buildPublishedProcedureCorrigendumNotice({
                procedure,
                corrigendum,
                documentation: null,
            });

            // Assert
            expect(corrigendumAnswers?.values[approvalDecisionNumberKey]).toBe(
                approvalDecisionNumber,
            );
            expect(corrigendumAnswers?.values[approvalDecisionDateKey]).toBe(
                approvalDecisionDate,
            );
            expectSuccessResult(notice);
            expect(notice.value.noticeChanges).toContainEqual(
                expect.objectContaining({
                    oldValue: importedConcessionName,
                    newValue: renamedConcession,
                }),
            );
            expect(notice.value.noticeChanges).not.toContainEqual(
                expect.objectContaining({ oldValue: approvalDecisionNumber }),
            );
        });

        it("validates a corrigendum of a migrated use-concession notice, whose procedure blanks the print-only subject the notice holds", async () => {
            // Arrange
            const { procedureId, publicationFormId } =
                await openPublishedProcedure();
            await procedurePublicationTestingRepository.stampMigratedNotice({
                procedureId,
                publicationFormId,
            });
            await Promise.all([
                procedureTestingRepository.stampBasicDataEnriched(procedureId),
                procedureTestingRepository.stampConcessionSubjectType(
                    procedureId,
                    ConcessionSubjectType.LegacyUseZk2018,
                ),
                procedurePublicationTestingRepository.setFormAnswer(
                    publicationFormId,
                    concessionSubjectTypeKey,
                    legacyUseSubjectTypeCode,
                ),
            ]);
            const amendmentResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(amendmentResult);
            const { amendmentId } = amendmentResult.value;
            await amendmentDecisionTestingRepository.markSigned(amendmentId);
            const { corrigendumPublicationId, corrigendumPublicationFormId } =
                await createBgCorrigendum(amendmentId);
            const corrigendumAnswers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    corrigendumPublicationFormId,
                );

            // Act
            const validationResult =
                await validateProcedurePublicationDraftAction({
                    procedurePublicationId: corrigendumPublicationId,
                });

            // Assert
            expect(corrigendumAnswers?.values[concessionSubjectTypeKey]).toBe(
                "",
            );
            expectSuccessResult(validationResult);
            expect(validationResult.value.issues).not.toContainEqual(
                expect.objectContaining({
                    nodeKey: concessionSubjectTypeKey,
                }),
            );
            expect(validationResult.value.passed).toBe(true);
        });

        it("offers a published corrigendum without its correction notice to the sweep, with its decision", async () => {
            // Arrange
            const before = createUuid();
            const { corrigendumPublicationId } =
                await publishBgAmendmentCorrigendum();

            // Act
            const procedurePublicationIds =
                await procedurePublicationReadOnlyRepository.findPublishedCorrigendaMissingCorrigendumNotice(
                    BgPublicationFormKey.ProcedureOpeningNotice,
                    100,
                    before,
                );

            // Assert
            expect(procedurePublicationIds).toContain(corrigendumPublicationId);
        });
    });

    describe("failure", () => {
        it("refuses a public document variant the publication does not have", async () => {
            // Arrange
            const { noticePublicationId } =
                await publishBgAmendmentCorrigendum();

            // Act
            const result = await getPublicPublicationDocumentDownloadUrl({
                procedurePublicationId: noticePublicationId,
                variant: ProcedurePublicationDocumentVariant.Consolidated,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("refuses to store the correction notice of a corrigendum that is not published", async () => {
            // Arrange
            const { amendmentId } = await openBgAmendment();
            const { corrigendumPublicationId } =
                await createBgCorrigendum(amendmentId);

            // Act
            const result = await storeProcedureCorrigendumNoticeDocument(
                corrigendumPublicationId,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    corrigendumPublicationId,
                );
            expect(link?.corrigendumNoticeDocumentId).toBeNull();
        });
    });
});
