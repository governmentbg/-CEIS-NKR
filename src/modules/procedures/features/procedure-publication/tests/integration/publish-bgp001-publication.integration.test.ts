import { describe, expect, it } from "vitest";
import {
    PublicationFormStatus,
    PublicationFormSubmissionStatus,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { answerKey } from "@/building-blocks/publication-forms-shared/domain";
import { expectSuccessResult } from "@/tests/default-assertions";
import { withExclusiveSequenceCounters } from "@/tests/integration/sequence-counter-lock";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { publishProcedureAction } from "../../../procedure/application/publish-procedure/publish-procedure.action";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { procedureRepository } from "../../../procedure/infrastructure/procedure-repository";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { PublicationFormPublishedOpenProcedureSubmission } from "../../application/domain-event-handlers/publication-form-published-open-procedure-submission";
import { PublicationFormStatusChangedSyncProcedurePublication } from "../../application/domain-event-handlers/publication-form-status-changed-sync-procedure-publication";
import { getProcedureAwaitingGazetteConfirmation } from "../../application/get-procedure-awaiting-gazette-confirmation/get-procedure-awaiting-gazette-confirmation";
import { saveProcedurePublicationDraftAction } from "../../application/save-procedure-publication-draft/save-procedure-publication-draft.action";
import { submitProcedurePublicationAction } from "../../application/submit-procedure-publication/submit-procedure-publication.action";
import { validateProcedurePublicationDraftAction } from "../../application/validate-procedure-publication-draft/validate-procedure-publication-draft.action";
import { ProcedurePublicationStatus } from "../../domain/procedure-publication-status";
import {
    capturedStatusChangedEvent,
    confirmStateGazettePublication,
    createBelowThresholdPublication,
    createPublicationAwaitingConfirmation,
    createValidatedPublication,
    fillPublicationForm,
    mintedPublicationNumberPattern,
    processScheduledSubmission,
    uuidV4Pattern,
} from "./bgp001-publication-fixture";
import { procedurePublicationTestingRepository } from "./procedure-publication-testing-repository";

describe("validateProcedurePublicationDraftAction for a bg:bgp001 form", () => {
    describe("success", () => {
        it("reports the form-level rules of an untouched notice and leaves it in draft", async () => {
            // Arrange
            const { procedurePublicationId, publicationFormId } =
                await createBelowThresholdPublication();

            // Act
            const result = await validateProcedurePublicationDraftAction({
                procedurePublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.passed).toBe(false);
            const raisedRuleIds = result.value.issues.map(
                (issue) => issue.ruleId,
            );
            expect(raisedRuleIds).toContain("communicationMeansRequired");
            expect(raisedRuleIds).toContain("documentationAccessRequired");
            expect(raisedRuleIds).toContain("constraint.required");
            const form =
                await procedurePublicationTestingRepository.findFormById(
                    publicationFormId,
                );
            expect(form?.status).toBe(PublicationFormStatus.Draft);
        });

        // The joint grantor block is bound and read-only, so the two authority
        // rows the procedure resolves are what satisfies the rule demanding at
        // least two parties to the agreement.
        it("certifies a completed joint notice, its two bound authority rows satisfying the joint-authorities rule", async () => {
            // Arrange
            const secondary = await createConcedent({
                organizationName: uniqueName("BGP001 Certify Joint Ministry"),
                concedentName: uniqueName("BGP001 Certify Joint Minister"),
            });
            const { procedureId, procedurePublicationId, publicationFormId } =
                await createBelowThresholdPublication({
                    jointConcedentOrganizationIds: [secondary.organizationId],
                });
            await fillPublicationForm(procedureId, procedurePublicationId);

            // Act
            const result = await validateProcedurePublicationDraftAction({
                procedurePublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(
                result.value.issues.map((issue) => issue.ruleId),
            ).not.toContain("jointConcessionAuthoritiesRequired");
            expect(result.value.passed).toBe(true);
            const form =
                await procedurePublicationTestingRepository.findFormById(
                    publicationFormId,
                );
            expect(form?.status).toBe(PublicationFormStatus.ReadyToSubmit);
        });

        it("certifies a completed notice and moves it to the ready-to-submit checkpoint", async () => {
            // Arrange
            const { procedureId, procedurePublicationId, publicationFormId } =
                await createBelowThresholdPublication();
            await fillPublicationForm(procedureId, procedurePublicationId);

            // Act
            const result = await validateProcedurePublicationDraftAction({
                procedurePublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.issues).toEqual([]);
            expect(result.value.passed).toBe(true);
            const form =
                await procedurePublicationTestingRepository.findFormById(
                    publicationFormId,
                );
            expect(form?.status).toBe(PublicationFormStatus.ReadyToSubmit);
        });

        it("returns a certified notice to draft once an answer changes", async () => {
            // Arrange
            const { procedurePublicationId, publicationFormId } =
                await createValidatedPublication();
            const answers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    publicationFormId,
                );

            // Act
            const saveResult = await saveProcedurePublicationDraftAction({
                procedurePublicationId,
                answers: {
                    formKey: answers?.formKey ?? "",
                    providerVersion: answers?.providerVersion ?? "",
                    values: {
                        ...answers?.values,
                        [answerKey("otherRelevantInformation")]:
                            uniqueName("Друга информация"),
                    },
                    repeatableInstances: answers?.repeatableInstances ?? {},
                },
            });

            // Assert
            expectSuccessResult(saveResult);
            const form =
                await procedurePublicationTestingRepository.findFormById(
                    publicationFormId,
                );
            expect(form?.status).toBe(PublicationFormStatus.Draft);
        });
    });
});

describe("publishProcedureAction for a below-threshold procedure", () => {
    describe("success", () => {
        it("schedules the submission and leaves the notice submitting with no serialized output", async () => {
            // Arrange
            const { procedureId, publicationFormId } =
                await createValidatedPublication();

            // Act
            const result = await publishProcedureAction({ procedureId });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("submitted");
            const form =
                await procedurePublicationTestingRepository.findFormById(
                    publicationFormId,
                );
            expect(form?.status).toBe(PublicationFormStatus.Submitting);
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    publicationFormId,
                );
            expect(submission?.attempt).toBe(1);
            expect(submission?.status).toBe(
                PublicationFormSubmissionStatus.Submitting,
            );
            expect(submission?.serializedOutput).toBeNull();
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.PendingPublication);
        });

        // The notice must not publish itself: the Държавен вестник issue that
        // carried it is known to nobody but the officer who saw it appear, so
        // the accepted hand-over parks at Submitted and the procedure keeps
        // awaiting a publisher until that person reports the issue.
        it("parks the notice at submitted as the scheduled submission is processed", async () => {
            // Arrange
            const { procedureId, procedurePublicationId, publicationFormId } =
                await createValidatedPublication();
            const publishResult = await publishProcedureAction({ procedureId });
            expectSuccessResult(publishResult);

            // Act
            await processScheduledSubmission(publicationFormId);

            // Assert
            const form =
                await procedurePublicationTestingRepository.findFormById(
                    publicationFormId,
                );
            expect(form?.status).toBe(PublicationFormStatus.Submitted);
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    publicationFormId,
                );
            expect(submission?.status).toBe(
                PublicationFormSubmissionStatus.Submitted,
            );
            expect(submission?.publishedAt).toBeNull();
            // The registry is this notice's publisher, so the identifier it is
            // registered under is minted here rather than given back by anyone;
            // a publication number is not the publisher's to give.
            expect(submission?.externalId).toMatch(uuidV4Pattern);
            expect(submission?.externalPublicationNumber).toBeNull();
            expect(submission?.submittedAnswers).not.toBeNull();
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.PendingPublication);
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    procedurePublicationId,
                );
            expect(link?.status).toBe(ProcedurePublicationStatus.Submitted);
        });

        it("publishes the notice as the officer confirms the Gazette issue that carried it", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();

            // Act
            await confirmStateGazettePublication(publication);

            // Assert
            const form =
                await procedurePublicationTestingRepository.findFormById(
                    publication.publicationFormId,
                );
            expect(form?.status).toBe(PublicationFormStatus.Published);
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    publication.publicationFormId,
                );
            expect(submission?.status).toBe(
                PublicationFormSubmissionStatus.Published,
            );
            expect(submission?.publishedAt).not.toBeNull();
            expect(submission?.externalId).toMatch(uuidV4Pattern);
            expect(submission?.externalPublicationNumber).toBeNull();
            expect(submission?.submittedAnswers).not.toBeNull();
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    publication.procedurePublicationId,
                );
            expect(link?.status).toBe(ProcedurePublicationStatus.Published);
        });

        it("opens the procedure for submissions and mints its Bulgarian publication number", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();
            await confirmStateGazettePublication(publication);
            const publishedEvent = capturedStatusChangedEvent(
                publication.publicationFormId,
                PublicationFormStatus.Published,
            );

            // Act
            await PublicationFormPublishedOpenProcedureSubmission.handle(
                publishedEvent,
            );

            // Assert
            const procedure = await procedureTestingRepository.findById(
                publication.procedureId,
            );
            expect(procedure?.status).toBe(ProcedureStatus.Open);
            expect(procedure?.batch?.publicationNumber).toMatch(
                /^\d{4}-\d+\/\d{2}\.\d{2}\.\d{4}$/,
            );
        });

        // No Bulgarian provider ever returns a publication number
        // (docs/adr/0013-concession-amendment-publication-forms.md, "Every
        // Bulgarian notice mints its own publication number"), so the notice's
        // own link row mints one from the registry-wide counter.
        it("mints a registry-issued publication number on the notice's own link row", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();
            await confirmStateGazettePublication(publication);
            const publishedEvent = capturedStatusChangedEvent(
                publication.publicationFormId,
                PublicationFormStatus.Published,
            );
            await withExclusiveSequenceCounters(async () => {
                const sequenceBefore =
                    await procedurePublicationTestingRepository.findBulgarianNoticePublicationNumberSequenceValue();

                // Act
                await PublicationFormPublishedOpenProcedureSubmission.handle(
                    publishedEvent,
                );

                // Assert
                const link =
                    await procedurePublicationTestingRepository.findLinkById(
                        publication.procedurePublicationId,
                    );
                expect(link?.publicationNumber).toMatch(
                    mintedPublicationNumberPattern,
                );
                const sequenceAfter =
                    await procedurePublicationTestingRepository.findBulgarianNoticePublicationNumberSequenceValue();
                expect(sequenceAfter).toBe((sequenceBefore ?? 0) + 1);
            });
        });

        it("mints no second publication number when the publication event is redelivered", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();
            await confirmStateGazettePublication(publication);
            const publishedEvent = capturedStatusChangedEvent(
                publication.publicationFormId,
                PublicationFormStatus.Published,
            );
            await PublicationFormPublishedOpenProcedureSubmission.handle(
                publishedEvent,
            );
            const linkAfterFirst =
                await procedurePublicationTestingRepository.findLinkById(
                    publication.procedurePublicationId,
                );
            await withExclusiveSequenceCounters(async () => {
                const sequenceAfterFirst =
                    await procedurePublicationTestingRepository.findBulgarianNoticePublicationNumberSequenceValue();

                // Act
                await PublicationFormPublishedOpenProcedureSubmission.handle(
                    publishedEvent,
                );

                // Assert
                const linkAfterSecond =
                    await procedurePublicationTestingRepository.findLinkById(
                        publication.procedurePublicationId,
                    );
                expect(linkAfterSecond?.publicationNumber).toBe(
                    linkAfterFirst?.publicationNumber,
                );
                const sequenceAfterSecond =
                    await procedurePublicationTestingRepository.findBulgarianNoticePublicationNumberSequenceValue();
                expect(sequenceAfterSecond).toBe(sequenceAfterFirst);
            });
        });

        // A joint concession is classified by the agreement, so grantor digit 3
        // replaces the municipal 2 the conducting concedent would give: services
        // (2), below threshold (7) yields the "1327" prefix.
        it("mints a joint procedure's publication number with the joint grantor digit", async () => {
            // Arrange
            const secondary = await createConcedent({
                organizationName: uniqueName("BGP001 Publish Joint Ministry"),
                concedentName: uniqueName("BGP001 Publish Joint Minister"),
            });
            const publication = await createPublicationAwaitingConfirmation({
                jointConcedentOrganizationIds: [secondary.organizationId],
            });
            await confirmStateGazettePublication(publication);
            const publishedEvent = capturedStatusChangedEvent(
                publication.publicationFormId,
                PublicationFormStatus.Published,
            );

            // Act
            await PublicationFormPublishedOpenProcedureSubmission.handle(
                publishedEvent,
            );

            // Assert
            const procedure = await procedureTestingRepository.findById(
                publication.procedureId,
            );
            expect(procedure?.status).toBe(ProcedureStatus.Open);
            expect(procedure?.batch?.publicationNumber).toMatch(
                /^1327-\d+\/\d{2}\.\d{2}\.\d{4}$/,
            );
        });

        // The Bulgarian provider answers no publication status, so the sweep's
        // kinds — derived from the providers that do — leave its submissions out.
        it("leaves a published Bulgarian notice out of the publication-check sweep", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();
            await confirmStateGazettePublication(publication);

            // Act
            const summary =
                await publicationFormService.checkPendingPublications([
                    publication.publicationFormId,
                ]);

            // Assert
            expect(summary.checked).toBe(0);
        });
    });

    describe("failure", () => {
        it("refuses a second publish of the same notice", async () => {
            // Arrange
            const { procedureId, publicationFormId } =
                await createValidatedPublication();
            const firstResult = await publishProcedureAction({ procedureId });
            expectSuccessResult(firstResult);

            // Act
            const result = await publishProcedureAction({ procedureId });

            // Assert
            expect(result.isSuccess).toBe(false);
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    publicationFormId,
                );
            expect(submission?.attempt).toBe(1);
        });
    });
});

async function loadRequiredProcedure(procedureId: string) {
    const procedure = await procedureRepository.findById(procedureId);

    if (!procedure) {
        throw new Error("Expected the procedure to exist.");
    }

    return procedure;
}

describe("getProcedureAwaitingGazetteConfirmation for a below-threshold procedure", () => {
    describe("success", () => {
        it("reports the notice as not yet submitted while the scheduled submission is pending", async () => {
            // Arrange
            const { procedureId, procedurePublicationId } =
                await createValidatedPublication();
            const publishResult = await publishProcedureAction({ procedureId });
            expectSuccessResult(publishResult);
            const procedure = await loadRequiredProcedure(procedureId);

            // Act
            const result =
                await getProcedureAwaitingGazetteConfirmation(procedure);

            // Assert
            expect(result).toEqual({
                procedurePublicationId,
                isSubmitted: false,
            });
        });

        it("reports the notice as submitted once the scheduled submission is processed", async () => {
            // Arrange
            const { procedureId, procedurePublicationId, publicationFormId } =
                await createValidatedPublication();
            const publishResult = await publishProcedureAction({ procedureId });
            expectSuccessResult(publishResult);
            await processScheduledSubmission(publicationFormId);
            const procedure = await loadRequiredProcedure(procedureId);

            // Act
            const result =
                await getProcedureAwaitingGazetteConfirmation(procedure);

            // Assert
            expect(result).toEqual({
                procedurePublicationId,
                isSubmitted: true,
            });
        });
    });
});

describe("PublicationFormStatusChangedSyncProcedurePublication", () => {
    describe("success", () => {
        it("keeps a submitted link when the earlier ready-to-submit event is handled late", async () => {
            // Arrange
            const { procedureId, procedurePublicationId, publicationFormId } =
                await createValidatedPublication();
            const publishResult = await publishProcedureAction({ procedureId });
            expectSuccessResult(publishResult);
            await processScheduledSubmission(publicationFormId);
            const staleEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.ReadyToSubmit,
            );

            // Act
            await PublicationFormStatusChangedSyncProcedurePublication.handle(
                staleEvent,
            );

            // Assert
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    procedurePublicationId,
                );
            expect(link?.status).toBe(ProcedurePublicationStatus.Submitted);
        });
    });
});

describe("submitProcedurePublicationAction for a bg:bgp001 form", () => {
    describe("success", () => {
        it("revalidates a certified notice whose deadline has since passed and refuses to submit it", async () => {
            // Arrange
            const { procedureId, procedurePublicationId, publicationFormId } =
                await createValidatedPublication();
            await procedureTestingRepository.setStatusAndSubmissionDeadline(
                procedureId,
                ProcedureStatus.Draft,
                new Date(Date.now() - 24 * 60 * 60 * 1000),
            );

            // Act
            const result = await submitProcedurePublicationAction({
                procedurePublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("validationFailed");
            if (result.value.outcome === "validationFailed") {
                expect(
                    result.value.validationReport.issues.map(
                        (issue) => issue.ruleId,
                    ),
                ).toContain("submissionDeadlineInFuture");
            }
            const form =
                await procedurePublicationTestingRepository.findFormById(
                    publicationFormId,
                );
            expect(form?.status).toBe(PublicationFormStatus.ReadyToSubmit);
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    publicationFormId,
                );
            expect(submission).toBeNull();
        });

        it("refuses to submit an incomplete notice and writes no attempt", async () => {
            // Arrange
            const { procedurePublicationId, publicationFormId } =
                await createBelowThresholdPublication();

            // Act
            const result = await submitProcedurePublicationAction({
                procedurePublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("validationFailed");
            const form =
                await procedurePublicationTestingRepository.findFormById(
                    publicationFormId,
                );
            expect(form?.status).toBe(PublicationFormStatus.Draft);
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    publicationFormId,
                );
            expect(submission).toBeNull();
        });
    });
});
