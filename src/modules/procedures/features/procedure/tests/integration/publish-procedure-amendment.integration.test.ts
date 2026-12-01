import { beforeEach, describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    cpvCodes,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
    PublicationFormSubmittedEvent,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSubmittedExternalId,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { capturedDomainEvents } from "@/tests/integration/context";
import {
    attachRequiredProcedureDocuments,
    createConcedent,
    createPublicImageDocument,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import {
    acceptedSubmitResponse,
    mockNoticeStatusFor,
    noticeStatusMock,
    noticeStatusResponse,
    passingSvrlBody,
    submitMock,
    validateMock,
} from "@/tests/integration/ted-enotice-client-test-double";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { amendmentDecisionTestingRepository } from "../../../amendment-decision/tests/integration/amendment-decision-testing-repository";
import { openingDecisionTestingRepository } from "../../../opening-decision/tests/integration/opening-decision-testing-repository";
import {
    createProcedureDocumentAction,
    getProcedureDocuments,
    ProcedureDocumentType,
    updateProcedureDocumentCurrentVersionAction,
    updateProcedureDocumentDescriptionAction,
    updateProcedureDocumentStatusAction,
} from "../../../procedure-documents";
import {
    createProcedureCorrigendumAction,
    createProcedurePublicationAction,
} from "../../../procedure-publication";
import { PublicationFormFailedReturnProcedureToDraft } from "../../../procedure-publication/application/domain-event-handlers/publication-form-failed-return-procedure-to-draft";
import { PublicationFormPublishedApplyProcedureAmendment } from "../../../procedure-publication/application/domain-event-handlers/publication-form-published-apply-procedure-amendment";
import { PublicationFormPublishedOpenProcedureSubmission } from "../../../procedure-publication/application/domain-event-handlers/publication-form-published-open-procedure-submission";
import { PublicationFormStatusChangedSyncProcedurePublication } from "../../../procedure-publication/application/domain-event-handlers/publication-form-status-changed-sync-procedure-publication";
import { PublicationFormSubmittedSubmitToTed } from "../../../procedure-publication/application/domain-event-handlers/publication-form-submitted-submit-to-ted";
import { getProcedurePublicationList } from "../../../procedure-publication/application/get-procedure-publication-list/get-procedure-publication-list";
import { validateProcedurePublicationDraftAction } from "../../../procedure-publication/application/validate-procedure-publication-draft/validate-procedure-publication-draft.action";
import { procedurePublicationTestingRepository } from "../../../procedure-publication/tests/integration/procedure-publication-testing-repository";
import { createProcedureAction } from "../../application/create-procedure/create-procedure.action";
import { createProcedureAmendmentAction } from "../../application/create-procedure-amendment/create-procedure-amendment.action";
import { publishProcedureAction } from "../../application/publish-procedure/publish-procedure.action";
import { publishProcedureAmendmentAction } from "../../application/publish-procedure-amendment/publish-procedure-amendment.action";
import { updateDraftBasicDataAction } from "../../application/update-draft-basic-data/update-draft-basic-data.action";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { ProcedureStatus } from "../../domain/procedure-status";
import { ProcedureType } from "../../domain/procedure-type";
import { ServicesSubType } from "../../domain/services-sub-type";
import { procedureRepository } from "../../infrastructure/procedure-repository";
import { procedureTestingRepository } from "./procedure-testing-repository";

const seededSettlement = settlements.all[0];
const futureSubmissionDeadline = new Date(
    Date.now() + 365 * 24 * 60 * 60 * 1000,
);

async function fillValidBasicData(procedureId: string): Promise<void> {
    const result = await updateDraftBasicDataAction({
        procedureId,
        concessionName: uniqueName("Amendment Publish Concession"),
        concessionSubjectType: ConcessionSubjectType.Services,
        servicesSubTypes: [ServicesSubType.Business],
        isSectorActivity: true,
        isReservedConcession: true,
        subjectShortDescription: "Subject description ".repeat(3),
        cpvMain: cpvCodes.all[0].id,
        cpvAdditional: [cpvCodes.all[1].id, cpvCodes.all[2].id],
        businessActivities: [
            {
                key: createUuid(),
                description: "Operation and maintenance of the ferry service.",
            },
        ],
        objectSettlement: seededSettlement.id,
        objectMunicipality: seededSettlement.municipalityId,
        objectNutsCode: nutsCodes.all[0].id,
        objectShortDescription: "Object description ".repeat(3),
        concessionTerritory: "Coastal territory sector nine.",
        hasAccessories: true,
        accessoriesDescription: "Two lighthouses and a pier.",
        geoLat: 42.5,
        geoLng: 23.25,
        estimatedValueEur: 1_250_000.75,
        maxDurationMonths: 120,
        durationCanChangeByOffer: true,
        procedureType: ProcedureType.Open,
        submissionDeadline: futureSubmissionDeadline,
        awardCriteria: [
            { criterionName: "Price", relativeWeight: 60 },
            { criterionName: "Quality", relativeWeight: 40 },
        ],
        euFunded: true,
        euProjectInfo: "EU cohesion operational programme 2021-2027.",
    });
    expectSuccessResult(result);
}

function capturedStatusChangedEvent(
    publicationFormId: string,
    status: PublicationFormStatus,
): PublicationFormStatusChangedEvent {
    const event = capturedDomainEvents.find(
        (candidate) =>
            candidate.type === PublicationFormStatusChangedEvent.type &&
            candidate.payload.publicationFormId === publicationFormId &&
            candidate.payload.status === status,
    );
    if (!event) {
        throw new Error(`Expected a ${status} status-changed event.`);
    }

    return event as unknown as PublicationFormStatusChangedEvent;
}

// Drives a new procedure to OPEN through the real publish + TED
// hand-over flow, leaving the creating officer signed in, so it can be amended.
async function openProcedure(
    jointConcedentOrganizationIds: string[] = [],
): Promise<{
    procedureId: string;
    organizationId: string;
    noticePublicationId: string;
}> {
    const { concedentId, organizationId } = await createConcedent({
        organizationName: uniqueName("Amendment Publish Municipality"),
        concedentName: uniqueName("Amendment Publish Concedent"),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedentId);

    const createResult = await createProcedureAction({
        concessionName: uniqueName("Amendment Publish Concession"),
        isAboveEuropeanThreshold: true,
        jointConcedentOrganizationIds,
    });
    expectSuccessResult(createResult);
    const { procedureId } = createResult.value;
    await fillValidBasicData(procedureId);
    await attachRequiredProcedureDocuments(procedureId);

    const createPublicationResult = await createProcedurePublicationAction({
        procedureId,
    });
    expectSuccessResult(createPublicationResult);
    const noticePublicationId =
        createPublicationResult.value.procedurePublicationId;
    await openingDecisionTestingRepository.markSigned(procedureId);

    validateMock.mockResolvedValue(passingSvrlBody());
    const validateResult = await validateProcedurePublicationDraftAction({
        procedurePublicationId: noticePublicationId,
    });
    expectSuccessResult(validateResult);

    submitMock.mockResolvedValue(acceptedSubmitResponse());
    const publishResult = await publishProcedureAction({ procedureId });
    expectSuccessResult(publishResult);
    if (publishResult.value.outcome !== "submitted") {
        throw new Error("Expected the publish to schedule a submission.");
    }

    const submittedEvent = capturedDomainEvents.find(
        (event) => event.type === PublicationFormSubmittedEvent.type,
    );
    if (!submittedEvent) {
        throw new Error("Expected a publication-form-submitted event.");
    }
    const noticePublicationFormId = String(
        submittedEvent.payload.publicationFormId,
    );
    await PublicationFormSubmittedSubmitToTed.handle(
        PublicationFormSubmittedEvent.create({
            publicationFormId: noticePublicationFormId,
            submissionId: String(submittedEvent.payload.submissionId),
        }),
    );

    const noticeSubmission =
        await procedureTestingRepository.findLatestSubmission(
            noticePublicationFormId,
        );

    mockNoticeStatusFor(
        expectSubmittedExternalId(noticeSubmission),
        noticeStatusResponse(
            "PUBLISHED",
            uniqueName("NOTICE").replace(/\s+/g, ""),
        ),
    );
    await publicationFormService.checkPendingPublications([
        noticePublicationFormId,
    ]);

    const publishedEvent = capturedStatusChangedEvent(
        noticePublicationFormId,
        PublicationFormStatus.Published,
    );
    await PublicationFormStatusChangedSyncProcedurePublication.handle(
        publishedEvent,
    );
    await PublicationFormPublishedOpenProcedureSubmission.handle(
        publishedEvent,
    );

    const procedure = await procedureTestingRepository.findById(procedureId);
    if (procedure?.status !== ProcedureStatus.Open) {
        throw new Error("Expected the procedure to be open for submission.");
    }

    return { procedureId, organizationId, noticePublicationId };
}

// Creates the amendment and marks its decision signed, the state the publish
// gate requires; the spec that exercises that gate passes `signDecision: false`.
async function createAmendment(
    procedureId: string,
    { signDecision = true }: { signDecision?: boolean } = {},
): Promise<string> {
    const result = await createProcedureAmendmentAction({ procedureId });
    expectSuccessResult(result);
    const { amendmentId } = result.value;

    if (signDecision) {
        await amendmentDecisionTestingRepository.markSigned(amendmentId);
    }

    return amendmentId;
}

async function createCorrigendum(amendmentId: string): Promise<{
    corrigendumPublicationId: string;
    corrigendumPublicationFormId: string;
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

async function promoteToReadyToSubmit(
    corrigendumPublicationId: string,
): Promise<void> {
    validateMock.mockResolvedValue(passingSvrlBody());
    const result = await validateProcedurePublicationDraftAction({
        procedurePublicationId: corrigendumPublicationId,
    });
    expectSuccessResult(result);
}

// Submits an amendment's corrigendum to TED and polls it through to Published,
// returning the resulting status-changed event and TED publication number
// without yet running the published-event reactions (stamping / open / apply-
// back), so each test drives exactly the handlers it exercises.
async function submitCorrigendumToTed(
    amendmentId: string,
    corrigendumPublicationId: string,
    corrigendumPublicationFormId: string,
): Promise<string> {
    await promoteToReadyToSubmit(corrigendumPublicationId);

    submitMock.mockResolvedValue(acceptedSubmitResponse());
    const publishResult = await publishProcedureAmendmentAction({
        procedureId: amendmentId,
    });
    expectSuccessResult(publishResult);
    if (publishResult.value.outcome !== "submitted") {
        throw new Error("Expected the amendment publish to submit to TED.");
    }

    const submittedEvent = capturedDomainEvents.find(
        (event) =>
            event.type === PublicationFormSubmittedEvent.type &&
            event.payload.publicationFormId === corrigendumPublicationFormId,
    );
    if (!submittedEvent) {
        throw new Error(
            "Expected a publication-form-submitted event for the corrigendum.",
        );
    }
    await PublicationFormSubmittedSubmitToTed.handle(
        PublicationFormSubmittedEvent.create({
            publicationFormId: corrigendumPublicationFormId,
            submissionId: String(submittedEvent.payload.submissionId),
        }),
    );

    const submission = await procedureTestingRepository.findLatestSubmission(
        corrigendumPublicationFormId,
    );

    return expectSubmittedExternalId(
        submission,
        "Expected the corrigendum submission to await publication.",
    );
}

async function submitAndPublishCorrigendum(
    amendmentId: string,
    corrigendumPublicationId: string,
    corrigendumPublicationFormId: string,
): Promise<{
    publishedEvent: PublicationFormStatusChangedEvent;
    tedPublicationNumber: string;
}> {
    const tedSubmissionId = await submitCorrigendumToTed(
        amendmentId,
        corrigendumPublicationId,
        corrigendumPublicationFormId,
    );

    const tedPublicationNumber = uniqueName("CORR").replace(/\s+/g, "");
    mockNoticeStatusFor(
        tedSubmissionId,
        noticeStatusResponse("PUBLISHED", tedPublicationNumber),
    );
    await publicationFormService.checkPendingPublications([
        corrigendumPublicationFormId,
    ]);

    return {
        publishedEvent: capturedStatusChangedEvent(
            corrigendumPublicationFormId,
            PublicationFormStatus.Published,
        ),
        tedPublicationNumber,
    };
}

// Runs the published-corrigendum reactions exactly as the worker does in
// production: sync the link status, stamp its identity (skipping open), then
// apply the amendment back into the original.
async function runPublishedCorrigendumHandlers(
    publishedEvent: PublicationFormStatusChangedEvent,
): Promise<void> {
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

// Drives an amendment through its corrigendum's publication and the published-
// event reactions, merging it back into its original.
async function applyAmendment(amendmentId: string): Promise<void> {
    const { corrigendumPublicationId, corrigendumPublicationFormId } =
        await createCorrigendum(amendmentId);
    const { publishedEvent } = await submitAndPublishCorrigendum(
        amendmentId,
        corrigendumPublicationId,
        corrigendumPublicationFormId,
    );
    await runPublishedCorrigendumHandlers(publishedEvent);
}

beforeEach(() => {
    validateMock.mockReset();
    submitMock.mockReset();
    noticeStatusMock.mockReset();
});

describe("publishProcedureAmendmentAction", () => {
    describe("success", () => {
        it("submits the amendment's corrigendum to TED and locks the amendment as pending publication", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const amendmentId = await createAmendment(procedureId);
            const { corrigendumPublicationId, corrigendumPublicationFormId } =
                await createCorrigendum(amendmentId);
            await promoteToReadyToSubmit(corrigendumPublicationId);
            submitMock.mockResolvedValue(acceptedSubmitResponse());

            // Act
            const result = await publishProcedureAmendmentAction({
                procedureId: amendmentId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toMatchObject({
                outcome: "submitted",
                originalProcedureId: procedureId,
            });
            // The amendment is locked against further draft edits while its
            // corrigendum is in flight, but never mints a Lot ID of its own.
            const amendment =
                await procedureTestingRepository.findById(amendmentId);
            expect(amendment?.status).toBe(ProcedureStatus.PendingPublication);
            expect(amendment?.batchId).toBeNull();
            // Only the corrigendum is handed over to TED.
            const corrigendumLink =
                await procedurePublicationTestingRepository.findLinkById(
                    corrigendumPublicationId,
                );
            expect(corrigendumLink?.publicationFormId).toBe(
                corrigendumPublicationFormId,
            );
            expect(corrigendumLink?.status).toBe(
                PublicationFormStatus.Submitting,
            );
            // The live original is untouched.
            const original =
                await procedureTestingRepository.findById(procedureId);
            expect(original?.status).toBe(ProcedureStatus.Open);
        });

        it("returns notReadyToPublish without submitting when the amendment has no corrigendum yet", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const amendmentId = await createAmendment(procedureId);
            // The notice submit inside openProcedure already used the mock; only
            // a submit from the amendment publish below should register now.
            submitMock.mockClear();

            // Act
            const result = await publishProcedureAmendmentAction({
                procedureId: amendmentId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("notReadyToPublish");
            if (result.value.outcome === "notReadyToPublish") {
                const { validation } = result.value;
                expect(validation.isValid).toBe(false);
                expectSuccessResult(validation.procedure);
                expectSuccessResult(validation.amendmentDecision);
                expectFailureResult(validation.publicationForm, {
                    kind: failureKind.notFound,
                });
                // The amendment carries the original's required documents, so the
                // newly gated document check passes even before a corrigendum
                // exists.
                expectSuccessResult(validation.documents);
            }
            expect(submitMock).not.toHaveBeenCalled();
        });

        it("returns notReadyToPublish without submitting when the corrigendum has not been validated", async () => {
            // Arrange — the corrigendum exists but was never validated, so it
            // does not hold the ReadyToSubmit checkpoint.
            const { procedureId } = await openProcedure();
            const amendmentId = await createAmendment(procedureId);
            await createCorrigendum(amendmentId);
            submitMock.mockClear();

            // Act
            const result = await publishProcedureAmendmentAction({
                procedureId: amendmentId,
            });

            // Assert — an uncertified corrigendum is never handed to the
            // publisher, so the amendment stays a draft.
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("notReadyToPublish");
            if (result.value.outcome === "notReadyToPublish") {
                const { validation } = result.value;
                expect(validation.isValid).toBe(false);
                expectSuccessResult(validation.procedure);
                expectSuccessResult(validation.amendmentDecision);
                expectSuccessResult(validation.documents);
                const publicationForm = validation.publicationForm;
                expectSuccessResult(publicationForm);
                expectFailureResult(publicationForm.value.readyToSubmit);
            }
            expect(submitMock).not.toHaveBeenCalled();
            const amendment =
                await procedureTestingRepository.findById(amendmentId);
            expect(amendment?.status).toBe(ProcedureStatus.Draft);
        });

        it("returns notReadyToPublish without submitting when the amendment decision is not signed", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const amendmentId = await createAmendment(procedureId, {
                signDecision: false,
            });
            const { corrigendumPublicationId } =
                await createCorrigendum(amendmentId);
            await promoteToReadyToSubmit(corrigendumPublicationId);
            submitMock.mockClear();

            // Act
            const result = await publishProcedureAmendmentAction({
                procedureId: amendmentId,
            });

            // Assert — the corrigendum is ready, but an unsigned decision alone
            // holds the publish back.
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("notReadyToPublish");
            if (result.value.outcome === "notReadyToPublish") {
                const { validation } = result.value;
                const decisionResult = validation.amendmentDecision;
                expect(validation.isValid).toBe(false);
                expectFailureResult(decisionResult, {
                    kind: failureKind.state,
                });
                expect(decisionResult.error.messageKeyword).toBe(
                    str.procedures.errors.amendmentDecisionNotSigned,
                );
                expectSuccessResult(validation.publicationForm);
                expectSuccessResult(validation.documents);
            }
            expect(submitMock).not.toHaveBeenCalled();
            const amendment =
                await procedureTestingRepository.findById(amendmentId);
            expect(amendment?.status).toBe(ProcedureStatus.Draft);
        });
    });

    describe("failure", () => {
        it("rejects publishing a procedure that is not an amendment", async () => {
            // Arrange
            const { procedureId } = await openProcedure();

            // Act
            const result = await publishProcedureAmendmentAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notAnAmendment,
            );
        });

        it("rejects publishing an amendment whose original procedure is terminated", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const amendmentId = await createAmendment(procedureId);
            await createCorrigendum(amendmentId);
            await procedureTestingRepository.setStatusAndSubmissionDeadline(
                procedureId,
                ProcedureStatus.Terminated,
                null,
            );

            // Act
            const result = await publishProcedureAmendmentAction({
                procedureId: amendmentId,
            });

            // Assert — nothing new may be submitted for a dead procedure, and the
            // amendment row survives as record.
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.amendmentOriginalTerminated,
            );
            const amendment =
                await procedureTestingRepository.findById(amendmentId);
            expect(amendment?.status).toBe(ProcedureStatus.Draft);
        });

        it("forbids publishing an amendment by an officer of another organization", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const amendmentId = await createAmendment(procedureId);
            await createCorrigendum(amendmentId);
            // Switches the signed-in officer to an unrelated organization.
            await createConcedent({
                organizationName: uniqueName("Foreign Publish Municipality"),
                concedentName: uniqueName("Foreign Publish Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                publishProcedureAmendmentAction({ procedureId: amendmentId }),
            ).rejects.toThrow();
            const amendment =
                await procedureTestingRepository.findById(amendmentId);
            expect(amendment?.status).toBe(ProcedureStatus.Draft);
        });
    });
});

describe("publishProcedureAction", () => {
    describe("failure", () => {
        it("rejects publishing an amendment through the original publish path", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const amendmentId = await createAmendment(procedureId);

            // Act
            const result = await publishProcedureAction({
                procedureId: amendmentId,
            });

            // Assert — an amendment goes live only via its corrigendum, never
            // the original path.
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.amendmentCannotGoLive,
            );
            const amendment =
                await procedureTestingRepository.findById(amendmentId);
            expect(amendment?.status).toBe(ProcedureStatus.Draft);
        });
    });
});

describe("PublicationFormFailedReturnProcedureToDraft", () => {
    describe("success", () => {
        it("returns the pending amendment to draft when TED refuses its corrigendum", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const amendmentId = await createAmendment(procedureId);
            const { corrigendumPublicationId, corrigendumPublicationFormId } =
                await createCorrigendum(amendmentId);
            const tedSubmissionId = await submitCorrigendumToTed(
                amendmentId,
                corrigendumPublicationId,
                corrigendumPublicationFormId,
            );
            // Publishing locked the amendment against further draft edits.
            const pending =
                await procedureTestingRepository.findById(amendmentId);
            expect(pending?.status).toBe(ProcedureStatus.PendingPublication);
            mockNoticeStatusFor(
                tedSubmissionId,
                noticeStatusResponse("VALIDATION_FAILED"),
            );
            await publicationFormService.checkPendingPublications([
                corrigendumPublicationFormId,
            ]);
            const failedEvent = capturedStatusChangedEvent(
                corrigendumPublicationFormId,
                PublicationFormStatus.PublicationFailed,
            );

            // Act
            await PublicationFormFailedReturnProcedureToDraft.handle(
                failedEvent,
            );

            // Assert — the lock is released so the author can fix and republish.
            const amendment =
                await procedureTestingRepository.findById(amendmentId);
            expect(amendment?.status).toBe(ProcedureStatus.Draft);
        });
    });
});

describe("PublicationFormPublishedOpenProcedureSubmission", () => {
    describe("success", () => {
        it("stamps a published corrigendum without opening the amendment or minting a publication number", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const amendmentId = await createAmendment(procedureId);
            const { corrigendumPublicationId, corrigendumPublicationFormId } =
                await createCorrigendum(amendmentId);
            const { publishedEvent, tedPublicationNumber } =
                await submitAndPublishCorrigendum(
                    amendmentId,
                    corrigendumPublicationId,
                    corrigendumPublicationFormId,
                );

            // Act
            await PublicationFormPublishedOpenProcedureSubmission.handle(
                publishedEvent,
            );

            // Assert — the amendment is neither opened nor renumbered: the
            // corrigendum leaves it pending publication (never Open)
            // with no Lot ID...
            const amendment =
                await procedureTestingRepository.findById(amendmentId);
            expect(amendment?.status).toBe(ProcedureStatus.PendingPublication);
            expect(amendment?.batchId).toBeNull();
            // ...while the corrigendum link carries the stamped TED identity.
            const corrigendumLink =
                await procedurePublicationTestingRepository.findLinkById(
                    corrigendumPublicationId,
                );
            expect(corrigendumLink?.publicationNumber).toBe(
                tedPublicationNumber,
            );
            expect(corrigendumLink?.noticeIdentifier).not.toBeNull();
        });
    });
});

describe("PublicationFormPublishedApplyProcedureAmendment", () => {
    describe("success", () => {
        it("merges the amendment into the original and deletes the amendment when its corrigendum publishes", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const originalBefore =
                await procedureTestingRepository.findById(procedureId);
            const amendmentId = await createAmendment(procedureId);
            const renamedConcession = uniqueName(
                "Applied Amendment Concession",
            );
            const renameResult = await updateDraftBasicDataAction({
                procedureId: amendmentId,
                concessionName: renamedConcession,
            });
            expectSuccessResult(renameResult);
            const decision =
                await amendmentDecisionTestingRepository.findByProcedureId(
                    amendmentId,
                );
            if (!decision) {
                throw new Error(
                    "Expected the amendment to carry a decision draft.",
                );
            }
            const decisionDocument = await createPublicImageDocument({
                scopeId: decision.id,
            });
            const { corrigendumPublicationId, corrigendumPublicationFormId } =
                await createCorrigendum(amendmentId);
            const { publishedEvent } = await submitAndPublishCorrigendum(
                amendmentId,
                corrigendumPublicationId,
                corrigendumPublicationFormId,
            );

            // Act
            await runPublishedCorrigendumHandlers(publishedEvent);

            // Assert — the amendment's edits are applied onto the original in
            // place, keeping its identity and Lot ID.
            const original =
                await procedureTestingRepository.findById(procedureId);
            expect(original?.concessionName).toBe(renamedConcession);
            expect(original?.status).toBe(ProcedureStatus.Open);
            expect(original?.batch?.publicationNumber).toBe(
                originalBefore?.batch?.publicationNumber ?? null,
            );
            // The amendment row is gone, its corrigendum moved onto the original.
            expect(
                await procedureTestingRepository.findById(amendmentId),
            ).toBeNull();
            // The signed decision moved onto the original instead of being
            // deleted, keeping it — and the blobs it owns — as permanent history.
            expect(
                (await amendmentDecisionTestingRepository.findById(decision.id))
                    ?.procedureId,
            ).toBe(procedureId);
            expect(
                await amendmentDecisionTestingRepository.findDocumentById(
                    decisionDocument.documentId,
                ),
            ).not.toBeNull();
            const list = await getProcedurePublicationList(procedureId);
            expectSuccessResult(list);
            expect(list.value.publications).toHaveLength(2);
            const movedCorrigendum =
                await procedurePublicationTestingRepository.findLinkById(
                    corrigendumPublicationId,
                );
            expect(movedCorrigendum?.procedureId).toBe(procedureId);
        });

        it("deletes the joint concedents a joint amendment copied, leaving the original's", async () => {
            // Arrange
            const partner = await createConcedent({
                organizationName: uniqueName("Amendment Publish Joint Org"),
                concedentName: uniqueName("Amendment Publish Joint Concedent"),
            });
            const jointConcedentOrganizationIds = [partner.organizationId];
            const { procedureId } = await openProcedure(
                jointConcedentOrganizationIds,
            );
            const amendmentId = await createAmendment(procedureId);
            const copiedJointConcedentOrganizationIds =
                await procedureTestingRepository.findJointConcedentOrganizationIds(
                    amendmentId,
                );

            // Act
            await applyAmendment(amendmentId);

            // Assert
            expect(copiedJointConcedentOrganizationIds).toEqual(
                jointConcedentOrganizationIds,
            );
            expect(
                await procedureTestingRepository.findById(amendmentId),
            ).toBeNull();
            expect(
                await procedureTestingRepository.findJointConcedentOrganizationIds(
                    amendmentId,
                ),
            ).toEqual([]);
            expect(
                await procedureTestingRepository.findJointConcedentOrganizationIds(
                    procedureId,
                ),
            ).toEqual(jointConcedentOrganizationIds);
        });

        it("applies a renamed concedent and joint concedent back onto the original", async () => {
            // Arrange
            const partner = await createConcedent({
                organizationName: uniqueName("Amendment Rename Joint Org"),
                concedentName: uniqueName("Amendment Rename Joint Concedent"),
            });
            const { procedureId } = await openProcedure([
                partner.organizationId,
            ]);
            const amendmentId = await createAmendment(procedureId);
            const renamedConcedent = uniqueName("Renamed Amendment Mayor");
            const renamedPartner = uniqueName("Renamed Amendment Minister");
            const renameResult = await updateDraftBasicDataAction({
                procedureId: amendmentId,
                concessionName: uniqueName("Amendment Rename Concession"),
                concedentName: renamedConcedent,
                jointConcedentNames: [
                    {
                        organizationId: partner.organizationId,
                        concedentName: renamedPartner,
                    },
                ],
            });
            expectSuccessResult(renameResult);

            // Act
            await applyAmendment(amendmentId);

            // Assert
            const original = await procedureRepository.findById(procedureId);
            expect(original?.concedentName).toBe(renamedConcedent);
            expect(original?.jointConcedents).toEqual([
                {
                    organizationId: partner.organizationId,
                    concedentName: renamedPartner,
                },
            ]);
        });

        // A corrigendum can be published by TED while a complaint holds the
        // procedure suspended; only the ruling may end that suspension.
        it("applies the fields but leaves a suspended original suspended", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const amendmentId = await createAmendment(procedureId);
            const renamedConcession = uniqueName(
                "Suspended Original Concession",
            );
            const renameResult = await updateDraftBasicDataAction({
                procedureId: amendmentId,
                concessionName: renamedConcession,
            });
            expectSuccessResult(renameResult);
            await procedureTestingRepository.setSuspension(procedureId);

            // Act
            await applyAmendment(amendmentId);

            // Assert
            const original =
                await procedureTestingRepository.findById(procedureId);
            expect(original?.concessionName).toBe(renamedConcession);
            expect(original?.status).toBe(ProcedureStatus.Suspended);
        });

        it("keeps every applied amendment's decision on the original across two amendment cycles", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const firstAmendmentId = await createAmendment(procedureId);
            const firstDecision =
                await amendmentDecisionTestingRepository.findByProcedureId(
                    firstAmendmentId,
                );
            await applyAmendment(firstAmendmentId);
            const secondAmendmentId = await createAmendment(procedureId);
            const secondDecision =
                await amendmentDecisionTestingRepository.findByProcedureId(
                    secondAmendmentId,
                );
            if (!firstDecision || !secondDecision) {
                throw new Error(
                    "Expected each amendment to carry a decision draft.",
                );
            }

            // Act
            await applyAmendment(secondAmendmentId);

            // Assert — the original accumulates one decision per applied
            // amendment; neither is overwritten or deleted.
            const decisions =
                await amendmentDecisionTestingRepository.findAllByProcedureId(
                    procedureId,
                );
            expect(decisions).toHaveLength(2);
            expect(decisions.map((decision) => decision.id)).toEqual(
                expect.arrayContaining([firstDecision.id, secondDecision.id]),
            );
        });

        it("merges the amendment's document edits — renamed fields, a new version, a linked new document, and a deletion — onto the original", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            // Give the original an extra, non-required document so the amendment
            // can delete it; the two required documents are the last of their
            // type and cannot be removed.
            const originalAnnex = await createPublicImageDocument({
                scopeId: procedureId,
            });
            expectSuccessResult(
                await createProcedureDocumentAction({
                    procedureId,
                    documentId: originalAnnex.documentId,
                    type: ProcedureDocumentType.DocumentationAnnexes,
                    description: uniqueName("Original annex"),
                }),
            );

            const amendmentId = await createAmendment(procedureId);
            const copies = await getProcedureDocuments(amendmentId);
            const copiedDocumentation = copies.find(
                (document) =>
                    document.type ===
                    ProcedureDocumentType.ConcessionDocumentation,
            );
            const copiedJustification = copies.find(
                (document) =>
                    document.type ===
                    ProcedureDocumentType.ConcessionJustification,
            );
            const copiedAnnex = copies.find(
                (document) =>
                    document.type ===
                    ProcedureDocumentType.DocumentationAnnexes,
            );
            if (!copiedDocumentation || !copiedJustification || !copiedAnnex) {
                throw new Error(
                    "Expected the amendment to copy the original's documents.",
                );
            }

            const renamedDescription = uniqueName("Amended documentation");
            expectSuccessResult(
                await updateProcedureDocumentDescriptionAction({
                    procedureDocumentId: copiedDocumentation.id,
                    description: renamedDescription,
                }),
            );

            const newJustificationVersion = await createPublicImageDocument({
                scopeId: amendmentId,
            });
            expectSuccessResult(
                await updateProcedureDocumentCurrentVersionAction({
                    procedureDocumentId: copiedJustification.id,
                    documentId: newJustificationVersion.documentId,
                }),
            );

            expectSuccessResult(
                await updateProcedureDocumentStatusAction({
                    procedureDocumentId: copiedAnnex.id,
                }),
            );

            const addedDocumentBlob = await createPublicImageDocument({
                scopeId: amendmentId,
            });
            const addedDocumentDescription = uniqueName("Added in amendment");
            expectSuccessResult(
                await createProcedureDocumentAction({
                    procedureId: amendmentId,
                    documentId: addedDocumentBlob.documentId,
                    type: ProcedureDocumentType.ProcedureReport,
                    description: addedDocumentDescription,
                }),
            );

            const { corrigendumPublicationId, corrigendumPublicationFormId } =
                await createCorrigendum(amendmentId);
            const { publishedEvent } = await submitAndPublishCorrigendum(
                amendmentId,
                corrigendumPublicationId,
                corrigendumPublicationFormId,
            );

            // Act
            await runPublishedCorrigendumHandlers(publishedEvent);

            // Assert — every amendment document edit is reflected on the original.
            const originalDocuments = await getProcedureDocuments(procedureId);
            const documentation = originalDocuments.find(
                (document) =>
                    document.type ===
                    ProcedureDocumentType.ConcessionDocumentation,
            );
            expect(documentation?.description).toBe(renamedDescription);

            const justification = originalDocuments.find(
                (document) =>
                    document.type ===
                    ProcedureDocumentType.ConcessionJustification,
            );
            expect(justification?.versions).toHaveLength(2);
            expect(
                justification?.versions.find((version) => version.isActive)
                    ?.documentId,
            ).toBe(newJustificationVersion.documentId);

            const addedDocument = originalDocuments.find(
                (document) =>
                    document.type === ProcedureDocumentType.ProcedureReport,
            );
            expect(addedDocument?.description).toBe(addedDocumentDescription);
            expect(
                addedDocument?.versions.find((version) => version.isActive)
                    ?.documentId,
            ).toBe(addedDocumentBlob.documentId);

            // The deleted annex is gone from the original's active set.
            expect(
                originalDocuments.some(
                    (document) =>
                        document.type ===
                        ProcedureDocumentType.DocumentationAnnexes,
                ),
            ).toBe(false);

            // The amendment row and all its remaining copied documents are gone.
            expect(
                await procedureTestingRepository.findById(amendmentId),
            ).toBeNull();
            expect(await getProcedureDocuments(amendmentId)).toHaveLength(0);
        });

        it("merges an amendment that replaces a required document with a new one of the same type", async () => {
            // Arrange — the amendment swaps the original's only concession
            // documentation for a freshly uploaded one: the replacement is added
            // first so the copy is no longer the last of its required type and
            // may be deleted.
            const { procedureId } = await openProcedure();
            const amendmentId = await createAmendment(procedureId);
            const copies = await getProcedureDocuments(amendmentId);
            const copiedDocumentation = copies.find(
                (document) =>
                    document.type ===
                    ProcedureDocumentType.ConcessionDocumentation,
            );
            if (!copiedDocumentation) {
                throw new Error(
                    "Expected the amendment to copy the required documentation.",
                );
            }

            const replacementBlob = await createPublicImageDocument({
                scopeId: amendmentId,
            });
            const replacementDescription = uniqueName("Replacement docs");
            expectSuccessResult(
                await createProcedureDocumentAction({
                    procedureId: amendmentId,
                    documentId: replacementBlob.documentId,
                    type: ProcedureDocumentType.ConcessionDocumentation,
                    description: replacementDescription,
                }),
            );
            expectSuccessResult(
                await updateProcedureDocumentStatusAction({
                    procedureDocumentId: copiedDocumentation.id,
                }),
            );

            const { corrigendumPublicationId, corrigendumPublicationFormId } =
                await createCorrigendum(amendmentId);
            const { publishedEvent } = await submitAndPublishCorrigendum(
                amendmentId,
                corrigendumPublicationId,
                corrigendumPublicationFormId,
            );

            // Act
            await runPublishedCorrigendumHandlers(publishedEvent);

            // Assert — the original keeps exactly one active document of the
            // required type: the replacement moved in, the superseded one gone.
            // The delete and the addition are weighed against the merged set, so
            // the last-required-document rule does not block the swap.
            const originalDocuments = await getProcedureDocuments(procedureId);
            const documentation = originalDocuments.filter(
                (document) =>
                    document.type ===
                    ProcedureDocumentType.ConcessionDocumentation,
            );
            expect(documentation).toHaveLength(1);
            expect(documentation[0]?.description).toBe(replacementDescription);
            expect(
                documentation[0]?.versions.find((version) => version.isActive)
                    ?.documentId,
            ).toBe(replacementBlob.documentId);
            expect(
                await procedureTestingRepository.findById(amendmentId),
            ).toBeNull();
            expect(await getProcedureDocuments(amendmentId)).toHaveLength(0);
        });

        it("does not double-apply when the corrigendum published event is re-delivered", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const amendmentId = await createAmendment(procedureId);
            const { corrigendumPublicationId, corrigendumPublicationFormId } =
                await createCorrigendum(amendmentId);
            const { publishedEvent } = await submitAndPublishCorrigendum(
                amendmentId,
                corrigendumPublicationId,
                corrigendumPublicationFormId,
            );
            await runPublishedCorrigendumHandlers(publishedEvent);

            // Act — the same published event is delivered a second time.
            await runPublishedCorrigendumHandlers(publishedEvent);

            // Assert — the original still holds exactly the notice and the one
            // moved corrigendum; nothing is applied twice.
            const list = await getProcedurePublicationList(procedureId);
            expectSuccessResult(list);
            expect(list.value.publications).toHaveLength(2);
            expect(
                await procedureTestingRepository.findById(amendmentId),
            ).toBeNull();
        });

        it("accumulates a second applied amendment's corrigendum as additional history on the original", async () => {
            // Arrange — apply a first amendment, then a second one on the now
            // reopened-for-amendment original.
            const { procedureId } = await openProcedure();
            const firstAmendmentId = await createAmendment(procedureId);
            const firstCorrigendum = await createCorrigendum(firstAmendmentId);
            const firstPublish = await submitAndPublishCorrigendum(
                firstAmendmentId,
                firstCorrigendum.corrigendumPublicationId,
                firstCorrigendum.corrigendumPublicationFormId,
            );
            await runPublishedCorrigendumHandlers(firstPublish.publishedEvent);

            const secondAmendmentId = await createAmendment(procedureId);
            const secondCorrigendum =
                await createCorrigendum(secondAmendmentId);
            const secondPublish = await submitAndPublishCorrigendum(
                secondAmendmentId,
                secondCorrigendum.corrigendumPublicationId,
                secondCorrigendum.corrigendumPublicationFormId,
            );

            // Act
            await runPublishedCorrigendumHandlers(secondPublish.publishedEvent);

            // Assert — the original now owns the notice plus both corrigenda
            // (the partial unique index leaves corrigenda unbounded).
            const list = await getProcedurePublicationList(procedureId);
            expectSuccessResult(list);
            expect(list.value.publications).toHaveLength(3);
            expect(
                await procedureTestingRepository.findById(secondAmendmentId),
            ).toBeNull();
        });
    });
});

describe("procedureRepository.updateIfUnchanged", () => {
    describe("success", () => {
        // The conditional write apply-back stands on, exercised directly: a
        // suspension published while the apply-back was preparing must not be
        // overwritten by the stale open status the apply-back read.
        it("returns false and leaves the row alone when the status changed under a stale apply-back", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const stale = await procedureRepository.findById(procedureId);
            if (!stale) {
                throw new Error("Expected the open procedure to exist.");
            }
            const statusBeforeApply = stale.status;
            await procedureTestingRepository.setSuspension(procedureId);

            // Act
            const updated = await procedureRepository.updateIfUnchanged(stale, {
                status: statusBeforeApply,
            });

            // Assert
            expect(updated).toBe(false);
            const stored =
                await procedureTestingRepository.findById(procedureId);
            expect(stored?.status).toBe(ProcedureStatus.Suspended);
        });
    });
});
