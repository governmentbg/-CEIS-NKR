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
import { openingDecisionTestingRepository } from "../../../opening-decision/tests/integration/opening-decision-testing-repository";
import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { createProcedureAmendmentAction } from "../../../procedure/application/create-procedure-amendment/create-procedure-amendment.action";
import { publishProcedureAction } from "../../../procedure/application/publish-procedure/publish-procedure.action";
import { updateDraftBasicDataAction } from "../../../procedure/application/update-draft-basic-data/update-draft-basic-data.action";
import { ConcessionSubjectType } from "../../../procedure/domain/concession-subject-type";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { ProcedureType } from "../../../procedure/domain/procedure-type";
import { ServicesSubType } from "../../../procedure/domain/services-sub-type";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { createProcedureDocumentAction } from "../../../procedure-documents/application/create-procedure-document/create-procedure-document.action";
import { ProcedureDocumentType } from "../../../procedure-documents/domain/procedure-document-type";
import { createProcedureCorrigendumAction } from "../../../procedure-publication/application/create-procedure-corrigendum/create-procedure-corrigendum.action";
import { createProcedurePublicationAction } from "../../../procedure-publication/application/create-procedure-publication/create-procedure-publication.action";
import { PublicationFormPublishedOpenProcedureSubmission } from "../../../procedure-publication/application/domain-event-handlers/publication-form-published-open-procedure-submission";
import { PublicationFormStatusChangedSyncProcedurePublication } from "../../../procedure-publication/application/domain-event-handlers/publication-form-status-changed-sync-procedure-publication";
import { PublicationFormSubmittedSubmitToTed } from "../../../procedure-publication/application/domain-event-handlers/publication-form-submitted-submit-to-ted";
import { saveProcedurePublicationDraftAction } from "../../../procedure-publication/application/save-procedure-publication-draft/save-procedure-publication-draft.action";
import { validateProcedurePublicationDraftAction } from "../../../procedure-publication/application/validate-procedure-publication-draft/validate-procedure-publication-draft.action";
import { procedurePublicationTestingRepository } from "../../../procedure-publication/tests/integration/procedure-publication-testing-repository";
import { getProcedureAmendmentComparisonData } from "../../application/get-procedure-amendment-comparison-data/get-procedure-amendment-comparison-data";

const seededSettlement = settlements.all[0];
const futureSubmissionDeadline = new Date(
    Date.now() + 365 * 24 * 60 * 60 * 1000,
);
const changeReasonDescriptionKey = "BT-762-notice#0";

async function fillValidBasicData(
    procedureId: string,
    concessionName: string,
): Promise<void> {
    const result = await updateDraftBasicDataAction({
        procedureId,
        concessionName,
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

interface OpenProcedureResult {
    readonly procedureId: string;
    readonly noticePublicationFormId: string;
    readonly concedentName: string;
}

// Drives a new above-European-threshold procedure to OPEN through the
// real publish + TED hand-over flow, leaving the creating officer signed in. Only
// an above-threshold procedure can grow a corrigendum, which the success case
// below needs in order to reach a draft amendment corrigendum at all.
async function openProcedure(
    concessionName: string,
): Promise<OpenProcedureResult> {
    const concedentName = uniqueName("Amendment Comparison Concedent");
    const { concedentId } = await createConcedent({
        organizationName: uniqueName("Amendment Comparison Municipality"),
        concedentName,
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedentId);

    const createResult = await createProcedureAction({
        concessionName: uniqueName("Amendment Comparison Draft"),
        isAboveEuropeanThreshold: true,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(createResult);
    const { procedureId } = createResult.value;
    await fillValidBasicData(procedureId, concessionName);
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

    const submission = await procedureTestingRepository.findLatestSubmission(
        noticePublicationFormId,
    );
    const externalId = expectSubmittedExternalId(submission);

    const tedPublicationNumber = uniqueName("PUB").replace(/\s+/g, "");
    mockNoticeStatusFor(
        externalId,
        noticeStatusResponse("PUBLISHED", tedPublicationNumber),
    );
    await publicationFormService.checkPendingPublications([
        noticePublicationFormId,
    ]);

    const publishedEvent = capturedDomainEvents.find(
        (event) =>
            event.type === PublicationFormStatusChangedEvent.type &&
            event.payload.publicationFormId === noticePublicationFormId &&
            event.payload.status === PublicationFormStatus.Published,
    );
    if (!publishedEvent) {
        throw new Error("Expected a published status-changed event.");
    }
    const event =
        publishedEvent as unknown as PublicationFormStatusChangedEvent;
    await PublicationFormPublishedOpenProcedureSubmission.handle(event);
    // Mirrors the published status onto the notice's link row exactly as
    // production does, so the amendment can create a corrigendum off it.
    await PublicationFormStatusChangedSyncProcedurePublication.handle(event);

    const procedure = await procedureTestingRepository.findById(procedureId);
    if (procedure?.status !== ProcedureStatus.Open) {
        throw new Error("Expected the procedure to be open for submission.");
    }

    return { procedureId, noticePublicationFormId, concedentName };
}

beforeEach(() => {
    validateMock.mockReset();
    submitMock.mockReset();
    noticeStatusMock.mockReset();
});

describe("getProcedureAmendmentComparisonData", () => {
    describe("failure", () => {
        it("returns a failure when the given procedure id is not an amendment", async () => {
            // Arrange
            const { procedureId } = await openProcedure(
                uniqueName("Amendment Comparison Non-Amendment"),
            );

            // Act
            const result =
                await getProcedureAmendmentComparisonData(procedureId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notAnAmendment,
            );
        });
    });

    describe("success", () => {
        it("returns the amendment's data compared against the original, headed by the original's concedent name and pinned to the original's last published notice rather than the in-progress corrigendum", async () => {
            // Arrange
            const originalConcessionName = uniqueName(
                "Amendment Comparison Original",
            );
            const {
                procedureId,
                noticePublicationFormId,
                concedentName: originalConcedentName,
            } = await openProcedure(originalConcessionName);

            const amendmentResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(amendmentResult);
            const { amendmentId } = amendmentResult.value;

            const editedConcessionName = uniqueName(
                "Amendment Comparison Edited",
            );
            const editedConcedentName = uniqueName(
                "Amendment Comparison Renamed Concedent",
            );
            const basicDataUpdateResult = await updateDraftBasicDataAction({
                procedureId: amendmentId,
                concessionName: editedConcessionName,
                concedentName: editedConcedentName,
            });
            expectSuccessResult(basicDataUpdateResult);

            const corrigendumResult = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });
            expectSuccessResult(corrigendumResult);
            const corrigendumPublicationId =
                corrigendumResult.value.procedurePublicationId;
            const corrigendumLink =
                await procedurePublicationTestingRepository.findLinkById(
                    corrigendumPublicationId,
                );
            if (!corrigendumLink) {
                throw new Error("Expected the corrigendum link to exist.");
            }
            const draftAnswers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    corrigendumLink.publicationFormId,
                );
            if (!draftAnswers) {
                throw new Error(
                    "Expected the corrigendum form to have answers.",
                );
            }
            const editedChangeReasonDescription = uniqueName(
                "Edited change reason description",
            );
            const saveDraftResult = await saveProcedurePublicationDraftAction({
                procedurePublicationId: corrigendumPublicationId,
                answers: {
                    ...draftAnswers,
                    values: {
                        ...draftAnswers.values,
                        [changeReasonDescriptionKey]:
                            editedChangeReasonDescription,
                    },
                },
            });
            expectSuccessResult(saveDraftResult);

            const extraDocumentDescription = uniqueName(
                "Extra amendment document",
            );
            const { documentId: extraDocumentId } =
                await createPublicImageDocument({ scopeId: amendmentId });
            const attachDocumentResult = await createProcedureDocumentAction({
                procedureId: amendmentId,
                documentId: extraDocumentId,
                type: ProcedureDocumentType.Other,
                description: extraDocumentDescription,
            });
            expectSuccessResult(attachDocumentResult);

            const noticeAnswers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    noticePublicationFormId,
                );
            const savedCorrigendumAnswers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    corrigendumLink.publicationFormId,
                );

            // Act
            const result =
                await getProcedureAmendmentComparisonData(amendmentId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.header.concedentName).toBe(
                originalConcedentName,
            );
            expect(result.value.originalBasicData.concessionName).toBe(
                originalConcessionName,
            );
            expect(result.value.amendmentBasicData.concessionName).toBe(
                editedConcessionName,
            );
            expect(result.value.amendmentBasicData.concedentName).toBe(
                editedConcedentName,
            );

            expect(result.value.originalPublicationAnswers).not.toBeNull();
            expect(result.value.originalPublicationAnswers).toEqual(
                noticeAnswers,
            );
            expect(
                result.value.originalPublicationAnswers?.values[
                    changeReasonDescriptionKey
                ],
            ).not.toBe(editedChangeReasonDescription);

            expect(result.value.amendmentPublicationAnswers).not.toBeNull();
            expect(result.value.amendmentPublicationAnswers).toEqual(
                savedCorrigendumAnswers,
            );
            expect(
                result.value.amendmentPublicationAnswers?.values[
                    changeReasonDescriptionKey
                ],
            ).toBe(editedChangeReasonDescription);

            expect(result.value.publicationFormSchema).not.toBeNull();
            expect(result.value.publicationFormSchema?.formKey).toBe(
                savedCorrigendumAnswers?.formKey,
            );

            expect(result.value.originalDocuments.length).toBeGreaterThan(0);
            for (const document of result.value.originalDocuments) {
                expect(document.sourceProcedureDocumentId).toBeNull();
            }

            const extraDocument = result.value.amendmentDocuments.find(
                (document) => document.description === extraDocumentDescription,
            );
            expect(extraDocument).toBeDefined();
            expect(extraDocument?.sourceProcedureDocumentId).toBeNull();
            expect(result.value.amendmentDocuments).toHaveLength(
                result.value.originalDocuments.length + 1,
            );
        });
    });
});
