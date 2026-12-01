import { beforeEach, describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    cpvCodes,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { prisma } from "@/building-blocks/infrastructure/database";
import { bulgarianNoticePublicationNumberSequenceName } from "@/building-blocks/infrastructure/publication-numbering";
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
import { withExclusiveSequenceCounters } from "@/tests/integration/sequence-counter-lock";
import {
    attachRequiredProcedureDocuments,
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import {
    acceptedSubmitResponse,
    failingSvrlBody,
    mockNoticeStatusFor,
    noticeStatusMock,
    noticeStatusResponse,
    passingSvrlBody,
    submitMock,
    validateMock,
} from "@/tests/integration/ted-enotice-client-test-double";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { openingDecisionTestingRepository } from "../../../opening-decision/tests/integration/opening-decision-testing-repository";
import { createProcedurePublicationAction } from "../../../procedure-publication";
import { PublicationFormFailedReturnProcedureToDraft } from "../../../procedure-publication/application/domain-event-handlers/publication-form-failed-return-procedure-to-draft";
import { PublicationFormPublishedOpenProcedureSubmission } from "../../../procedure-publication/application/domain-event-handlers/publication-form-published-open-procedure-submission";
import { PublicationFormSubmittedSubmitToTed } from "../../../procedure-publication/application/domain-event-handlers/publication-form-submitted-submit-to-ted";
import { validateProcedurePublicationDraftAction } from "../../../procedure-publication/application/validate-procedure-publication-draft/validate-procedure-publication-draft.action";
import { createProcedureAction } from "../../application/create-procedure/create-procedure.action";
import { openProcedureSubmission } from "../../application/open-procedure-submission/open-procedure-submission";
import { publishProcedureAction } from "../../application/publish-procedure/publish-procedure.action";
import { updateDraftBasicDataAction } from "../../application/update-draft-basic-data/update-draft-basic-data.action";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { ProcedureStatus } from "../../domain/procedure-status";
import { ProcedureType } from "../../domain/procedure-type";
import { ServicesSubType } from "../../domain/services-sub-type";
import { procedureTestingRepository } from "./procedure-testing-repository";

// The counter row openProcedureSubmission draws Lot ID sequence values from,
// restated here so the no-gap spec can assert the row is untouched.
const procedureLotSequenceName = "procedure";

const seededSettlement = settlements.all[0];
const futureSubmissionDeadline = new Date(
    Date.now() + 365 * 24 * 60 * 60 * 1000,
);

// Fills every field the procedure completeness validation requires, so the
// publish gate on procedure.validateForPublication() passes.
async function fillValidBasicData(
    procedureId: string,
    concessionName: string,
): Promise<void> {
    const result = await updateDraftBasicDataAction({
        procedureId,
        concessionName,
        concessionSubjectType: ConcessionSubjectType.Services,
        servicesSubTypes: [ServicesSubType.Business],
        isSectorActivity: false,
        isReservedConcession: false,
        subjectShortDescription: "x".repeat(60),
        cpvMain: cpvCodes.all[0].id,
        objectSettlement: seededSettlement.id,
        objectMunicipality: seededSettlement.municipalityId,
        objectNutsCode: nutsCodes.all[0].id,
        objectShortDescription: "x".repeat(40),
        geoLat: 42,
        geoLng: 23,
        estimatedValueEur: 1_000_000,
        maxDurationMonths: 120,
        durationCanChangeByOffer: false,
        procedureType: ProcedureType.Open,
        submissionDeadline: futureSubmissionDeadline,
        awardCriteria: [{ criterionName: "Price", relativeWeight: 100 }],
        euFunded: false,
    });
    expectSuccessResult(result);
}

// Builds a procedure that satisfies every publish gate except the signed
// opening decision, which each test applies (or skips) explicitly.
async function createPublishableProcedure({
    attachDocuments = true,
}: {
    readonly attachDocuments?: boolean;
} = {}): Promise<{
    procedureId: string;
    procedurePublicationId: string;
    publisherEmail: string;
}> {
    const { concedentId, invitationEmail } = await createConcedent({
        organizationName: uniqueName("Publish Municipality"),
        concedentName: uniqueName("Publish Roads Concedent"),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedentId);

    const createProcedureResult = await createProcedureAction({
        concessionName: uniqueName("Publish Concession"),
        isAboveEuropeanThreshold: true,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(createProcedureResult);
    const { procedureId } = createProcedureResult.value;
    await fillValidBasicData(procedureId, uniqueName("Publish Concession"));
    if (attachDocuments) {
        await attachRequiredProcedureDocuments(procedureId);
    }

    const createPublicationResult = await createProcedurePublicationAction({
        procedureId,
    });
    expectSuccessResult(createPublicationResult);

    return {
        procedureId,
        procedurePublicationId:
            createPublicationResult.value.procedurePublicationId,
        publisherEmail: invitationEmail,
    };
}

async function promoteFormToReadyToSubmit(
    procedurePublicationId: string,
): Promise<void> {
    validateMock.mockResolvedValue(passingSvrlBody());
    const result = await validateProcedurePublicationDraftAction({
        procedurePublicationId,
    });
    expectSuccessResult(result);
    expect(result.value.passed).toBe(true);
}

// Drives a procedure through the full new publish flow and the TED hand-over,
// so a submission genuinely awaits TED's publication decision while the
// procedure is pending publication.
async function publishProcedureToTed(): Promise<{
    procedureId: string;
    publicationFormId: string;
    tedSubmissionId: string;
}> {
    const { procedureId, procedurePublicationId } =
        await createPublishableProcedure();
    await openingDecisionTestingRepository.markSigned(procedureId);
    await promoteFormToReadyToSubmit(procedurePublicationId);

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
    await PublicationFormSubmittedSubmitToTed.handle(
        PublicationFormSubmittedEvent.create({
            publicationFormId: String(submittedEvent.payload.publicationFormId),
            submissionId: String(submittedEvent.payload.submissionId),
        }),
    );

    const publicationFormId = String(submittedEvent.payload.publicationFormId);
    const submission =
        await procedureTestingRepository.findLatestSubmission(
            publicationFormId,
        );

    return {
        procedureId,
        publicationFormId,
        tedSubmissionId: expectSubmittedExternalId(submission),
    };
}

// A publish run emits more than one event per destination status — the
// validation checkpoint and a reopening after a refused notice both land on
// ReadyToSubmit — so the transition, not the destination alone, identifies the
// event a test means to hand to a handler.
function capturedStatusChangedEvent(
    publicationFormId: string,
    previousStatus: PublicationFormStatus,
    status: PublicationFormStatus,
): PublicationFormStatusChangedEvent {
    const event = capturedDomainEvents.find(
        (candidate) =>
            candidate.type === PublicationFormStatusChangedEvent.type &&
            candidate.payload.publicationFormId === publicationFormId &&
            candidate.payload.previousStatus === previousStatus &&
            candidate.payload.status === status,
    );
    if (!event) {
        throw new Error(
            `Expected a ${previousStatus} to ${status} status-changed event.`,
        );
    }

    return event as unknown as PublicationFormStatusChangedEvent;
}

beforeEach(() => {
    validateMock.mockReset();
    submitMock.mockReset();
    noticeStatusMock.mockReset();
});

describe("publishProcedureAction", () => {
    describe("success", () => {
        it("publishes a fully prepared procedure and moves it to pending publication", async () => {
            // Arrange
            const { procedureId, procedurePublicationId, publisherEmail } =
                await createPublishableProcedure();
            await openingDecisionTestingRepository.markSigned(procedureId);
            await promoteFormToReadyToSubmit(procedurePublicationId);
            validateMock.mockClear();
            submitMock.mockResolvedValue(acceptedSubmitResponse());

            // Act
            const result = await publishProcedureAction({ procedureId });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("submitted");
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.PendingPublication);
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(form?.status).toBe("submitting");
            const submission =
                await procedureTestingRepository.findLatestSubmission(
                    form?.id ?? "",
                );
            expect(submission?.status).toBe("submitting");
            expect(submission?.noticeAuthorEmail).toBe(publisherEmail);
            // The ReadyToSubmit checkpoint is reused, so the publish does not
            // revalidate against TED.
            expect(validateMock).not.toHaveBeenCalled();
        });

        it("refuses a never-certified form without calling TED", async () => {
            // Arrange
            const { procedureId } = await createPublishableProcedure();
            await openingDecisionTestingRepository.markSigned(procedureId);

            // Act
            const result = await publishProcedureAction({ procedureId });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("notReadyToPublish");
            if (result.value.outcome === "notReadyToPublish") {
                const { validation } = result.value;
                expect(validation.isValid).toBe(false);
                expectSuccessResult(validation.procedure);
                expectSuccessResult(validation.openingDecision);
                expectSuccessResult(validation.publicationForm);
                expectFailureResult(
                    validation.publicationForm.value.readyToSubmit,
                    { kind: failureKind.state },
                );
            }
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Draft);
            expect(validateMock).not.toHaveBeenCalled();
            expect(submitMock).not.toHaveBeenCalled();
        });

        it("refuses a form whose validation TED did not pass", async () => {
            // Arrange
            const { procedureId, procedurePublicationId } =
                await createPublishableProcedure();
            await openingDecisionTestingRepository.markSigned(procedureId);
            validateMock.mockResolvedValue(failingSvrlBody());
            const validationResult =
                await validateProcedurePublicationDraftAction({
                    procedurePublicationId,
                });
            expectSuccessResult(validationResult);
            expect(validationResult.value.passed).toBe(false);
            validateMock.mockClear();

            // Act
            const result = await publishProcedureAction({ procedureId });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("notReadyToPublish");
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Draft);
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(form?.status).toBe("draft");
            expect(validateMock).not.toHaveBeenCalled();
            expect(submitMock).not.toHaveBeenCalled();
        });

        it("returns the publish validation values without submitting when the procedure is not ready", async () => {
            // Arrange
            const { concedentId } = await createConcedent({
                organizationName: uniqueName("Unready Municipality"),
                concedentName: uniqueName("Unready Roads Concedent"),
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedentId);
            const concessionName = uniqueName("Unready Concession");
            const createProcedureResult = await createProcedureAction({
                concessionName,
                isAboveEuropeanThreshold: true,
                jointConcedentOrganizationIds: [],
            });
            expectSuccessResult(createProcedureResult);
            const { procedureId } = createProcedureResult.value;
            expectSuccessResult(
                await updateDraftBasicDataAction({
                    procedureId,
                    concessionName,
                    concessionSubjectType: ConcessionSubjectType.Services,
                    servicesSubTypes: [ServicesSubType.Business],
                }),
            );
            const createPublicationResult =
                await createProcedurePublicationAction({ procedureId });
            expectSuccessResult(createPublicationResult);

            // Act
            const result = await publishProcedureAction({ procedureId });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("notReadyToPublish");
            if (result.value.outcome === "notReadyToPublish") {
                const { validation } = result.value;
                expect(validation.isValid).toBe(false);
                expectFailureResult(validation.procedure, {
                    kind: failureKind.validation,
                });
                expectFailureResult(validation.openingDecision, {
                    kind: failureKind.state,
                });
                expectSuccessResult(validation.publicationForm);
                expect(validation.publicationForm.value.status).toBe("draft");
                expectFailureResult(
                    validation.publicationForm.value.readyToSubmit,
                    { kind: failureKind.state },
                );
            }
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Draft);
            const form =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            expect(form?.status).toBe("draft");
            expect(validateMock).not.toHaveBeenCalled();
            expect(submitMock).not.toHaveBeenCalled();
        });

        it("refuses a procedure whose required documents are missing", async () => {
            // Arrange
            const { procedureId, procedurePublicationId } =
                await createPublishableProcedure({ attachDocuments: false });
            await openingDecisionTestingRepository.markSigned(procedureId);
            await promoteFormToReadyToSubmit(procedurePublicationId);
            validateMock.mockClear();

            // Act
            const result = await publishProcedureAction({ procedureId });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("notReadyToPublish");
            if (result.value.outcome === "notReadyToPublish") {
                const { validation } = result.value;
                expect(validation.isValid).toBe(false);
                expectSuccessResult(validation.procedure);
                expectSuccessResult(validation.openingDecision);
                expectFailureResult(validation.documents, {
                    kind: failureKind.validation,
                });
            }
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Draft);
            expect(submitMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("rejects a publish for a procedure that is already pending publication", async () => {
            // Arrange
            const { procedureId, procedurePublicationId } =
                await createPublishableProcedure();
            await openingDecisionTestingRepository.markSigned(procedureId);
            await promoteFormToReadyToSubmit(procedurePublicationId);
            submitMock.mockResolvedValue(acceptedSubmitResponse());
            const firstResult = await publishProcedureAction({ procedureId });
            expectSuccessResult(firstResult);

            // Act
            const result = await publishProcedureAction({ procedureId });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.PendingPublication);
        });

        it("rejects an unknown procedure", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const unknownProcedureId = createUuid();

            // Act
            const result = await publishProcedureAction({
                procedureId: unknownProcedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("rejects a publish by an officer of another organization", async () => {
            // Arrange
            const { procedureId } = await createPublishableProcedure();
            await createConcedent({
                organizationName: uniqueName("Foreign Municipality"),
                concedentName: uniqueName("Foreign Roads Concedent"),
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });

            // Act + Assert
            await expect(
                publishProcedureAction({ procedureId }),
            ).rejects.toThrow();
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Draft);
        });
    });
});

describe("PublicationFormFailedReturnProcedureToDraft", () => {
    describe("success", () => {
        it("returns the pending procedure to draft when TED's validation refused the notice", async () => {
            // Arrange
            const { procedureId, publicationFormId, tedSubmissionId } =
                await publishProcedureToTed();
            mockNoticeStatusFor(
                tedSubmissionId,
                noticeStatusResponse("VALIDATION_FAILED"),
            );
            await publicationFormService.checkPendingPublications([
                publicationFormId,
            ]);
            const failedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Submitted,
                PublicationFormStatus.PublicationFailed,
            );

            // Act
            await PublicationFormFailedReturnProcedureToDraft.handle(
                failedEvent,
            );

            // Assert
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Draft);
        });

        it("returns the pending procedure to draft when TED stopped the notice", async () => {
            // Arrange
            const { procedureId, publicationFormId, tedSubmissionId } =
                await publishProcedureToTed();
            mockNoticeStatusFor(
                tedSubmissionId,
                noticeStatusResponse("STOPPED"),
            );
            await publicationFormService.checkPendingPublications([
                publicationFormId,
            ]);
            const reopenedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Submitted,
                PublicationFormStatus.ReadyToSubmit,
            );

            // Act
            await PublicationFormFailedReturnProcedureToDraft.handle(
                reopenedEvent,
            );

            // Assert
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Draft);
        });

        it("skips a ready-to-submit checkpoint reached while the procedure is still in draft", async () => {
            // Arrange
            const { procedureId, procedurePublicationId } =
                await createPublishableProcedure();
            await promoteFormToReadyToSubmit(procedurePublicationId);
            const link =
                await procedureTestingRepository.findProcedurePublication(
                    procedureId,
                );
            const promotedEvent = capturedStatusChangedEvent(
                link?.publicationFormId ?? "",
                PublicationFormStatus.Draft,
                PublicationFormStatus.ReadyToSubmit,
            );

            // Act
            await PublicationFormFailedReturnProcedureToDraft.handle(
                promotedEvent,
            );

            // Assert
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Draft);
        });

        it("keeps the pending procedure when the ready-to-submit checkpoint is handled after the notice was published", async () => {
            // Arrange — the checkpoint event is queued before the publish and
            // can be handled after it, which must not undo the publish.
            const { procedureId, publicationFormId } =
                await publishProcedureToTed();
            const promotedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Draft,
                PublicationFormStatus.ReadyToSubmit,
            );

            // Act
            await PublicationFormFailedReturnProcedureToDraft.handle(
                promotedEvent,
            );

            // Assert
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.PendingPublication);
        });
    });
});

describe("PublicationFormPublishedOpenProcedureSubmission", () => {
    describe("success", () => {
        it("opens the pending procedure for submissions when TED publishes the notice", async () => {
            // Arrange
            const { procedureId, publicationFormId, tedSubmissionId } =
                await publishProcedureToTed();
            mockNoticeStatusFor(
                tedSubmissionId,
                noticeStatusResponse("PUBLISHED", "00123458-2026"),
            );
            await publicationFormService.checkPendingPublications([
                publicationFormId,
            ]);
            const publishedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Submitted,
                PublicationFormStatus.Published,
            );

            // Act
            await PublicationFormPublishedOpenProcedureSubmission.handle(
                publishedEvent,
            );

            // Assert
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Open);
        });

        it("stamps the official Lot ID from the TED publication date when the notice publishes", async () => {
            // Arrange — a municipal (grantor 2), above-threshold (8), services
            // (2) procedure yields the "1228" prefix; TED reports 11.07.2026.
            const { procedureId, publicationFormId, tedSubmissionId } =
                await publishProcedureToTed();
            mockNoticeStatusFor(
                tedSubmissionId,
                noticeStatusResponse(
                    "PUBLISHED",
                    "00123459-2026",
                    "2026-07-11",
                ),
            );
            await publicationFormService.checkPendingPublications([
                publicationFormId,
            ]);
            const publishedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Submitted,
                PublicationFormStatus.Published,
            );

            // Act
            await PublicationFormPublishedOpenProcedureSubmission.handle(
                publishedEvent,
            );

            // Assert — sequence is registry-wide, so match the format, not a
            // fixed number.
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Open);
            expect(procedure?.batch?.publicationNumber).toMatch(
                /^1228-\d+\/11\.07\.2026$/,
            );
        });

        // TED can report Published with no `publicationId`; the registry's own
        // minted number is reserved for Bulgarian notices, so the link keeps
        // waiting for TED's number instead of taking a placeholder.
        it("mints no registry publication number for a TED notice published without one", async () => {
            // Arrange
            const { publicationFormId, tedSubmissionId } =
                await publishProcedureToTed();
            mockNoticeStatusFor(
                tedSubmissionId,
                noticeStatusResponse("PUBLISHED"),
            );
            await publicationFormService.checkPendingPublications([
                publicationFormId,
            ]);
            const publishedEvent = capturedStatusChangedEvent(
                publicationFormId,
                PublicationFormStatus.Submitted,
                PublicationFormStatus.Published,
            );
            await withExclusiveSequenceCounters(async () => {
                const sequenceBefore =
                    await prisma.publicationNumberSequence.findUnique({
                        where: {
                            name: bulgarianNoticePublicationNumberSequenceName,
                        },
                    });

                // Act
                await PublicationFormPublishedOpenProcedureSubmission.handle(
                    publishedEvent,
                );

                // Assert
                const link =
                    await prisma.procedurePublication.findUniqueOrThrow({
                        where: { publicationFormId },
                    });
                expect(link.publicationNumber).toBeNull();
                const sequenceAfter =
                    await prisma.publicationNumberSequence.findUnique({
                        where: {
                            name: bulgarianNoticePublicationNumberSequenceName,
                        },
                    });
                expect(sequenceAfter?.value).toBe(sequenceBefore?.value);
            });
        });
    });
});

describe("openProcedureSubmission", () => {
    describe("success", () => {
        // Two workers can pick up the same publication event at once. The Lot
        // ID must be minted once and only one sequence value spent: a value no
        // procedure carries is a permanent gap in the register's numbering.
        it("mints one Lot ID from one sequence value when two openings run concurrently", async () => {
            // Arrange
            const { procedureId } = await publishProcedureToTed();
            const publishedAt = new Date("2026-07-11T00:00:00.000Z");
            await withExclusiveSequenceCounters(async () => {
                const sequenceBefore =
                    await prisma.publicationNumberSequence.findUnique({
                        where: { name: procedureLotSequenceName },
                    });

                // Act
                const [firstResult, secondResult] = await Promise.all([
                    openProcedureSubmission(procedureId, publishedAt),
                    openProcedureSubmission(procedureId, publishedAt),
                ]);

                // Assert
                expectSuccessResult(firstResult);
                expectSuccessResult(secondResult);
                const procedure =
                    await procedureTestingRepository.findById(procedureId);
                expect(procedure?.status).toBe(ProcedureStatus.Open);
                expect(procedure?.batch?.publicationNumber).toMatch(
                    /^1228-\d+\/11\.07\.2026$/,
                );
                const sequenceAfter =
                    await prisma.publicationNumberSequence.findUnique({
                        where: { name: procedureLotSequenceName },
                    });
                expect(sequenceAfter?.value).toBe(
                    (sequenceBefore?.value ?? 0) + 1,
                );
            });
        });
    });

    describe("failure", () => {
        // A refused open must not spend a sequence value: a burnt value is a
        // permanent gap in the register's numbering. Called with no ambient
        // transaction, so the rollback under test is openProcedureSubmission's
        // own rather than the worker's per-handler one.
        it("allocates no sequence value when the procedure is no longer awaiting publication", async () => {
            // Arrange — a failed attempt has already returned the procedure to
            // Draft, which is the state a late publication event finds.
            const { procedureId } = await createPublishableProcedure();
            await withExclusiveSequenceCounters(async () => {
                const sequenceBefore =
                    await prisma.publicationNumberSequence.findUnique({
                        where: { name: procedureLotSequenceName },
                    });

                // Act
                const result = await openProcedureSubmission(
                    procedureId,
                    new Date("2026-07-11T00:00:00.000Z"),
                );

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                const procedure =
                    await procedureTestingRepository.findById(procedureId);
                expect(procedure?.status).toBe(ProcedureStatus.Draft);
                expect(procedure?.batchId).toBeNull();
                const sequenceAfter =
                    await prisma.publicationNumberSequence.findUnique({
                        where: { name: procedureLotSequenceName },
                    });
                expect(sequenceAfter?.value ?? null).toBe(
                    sequenceBefore?.value ?? null,
                );
            });
        });
    });
});
