import { beforeEach, describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { ConcessionNoticeRegime } from "@/building-blocks/domain/concession-notice-regime";
import {
    cpvCodes,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    BgPublicationFormKey,
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
    PublicationFormSubmittedEvent,
    publicationFormService,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared";
import { getProcedureAwardNoticeSource } from "@/modules/procedures/contract";
import {
    expectFailureResult,
    expectSubmittedExternalId,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { capturedDomainEvents } from "@/tests/integration/context";
import {
    attachRequiredProcedureDocuments,
    createConcedent,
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
import { getProcedureBasicData } from "../../../procedure/application/get-procedure-basic-data/get-procedure-basic-data";
import { publishProcedureAction } from "../../../procedure/application/publish-procedure/publish-procedure.action";
import { updateDraftBasicDataAction } from "../../../procedure/application/update-draft-basic-data/update-draft-basic-data.action";
import { ConcessionSubjectType } from "../../../procedure/domain/concession-subject-type";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { ProcedureType } from "../../../procedure/domain/procedure-type";
import { ServicesSubType } from "../../../procedure/domain/services-sub-type";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { createProcedureCorrigendumAction } from "../../application/create-procedure-corrigendum/create-procedure-corrigendum.action";
import { createProcedurePublicationAction } from "../../application/create-procedure-publication/create-procedure-publication.action";
import { deleteProcedureOpeningNoticeAction } from "../../application/delete-procedure-opening-notice/delete-procedure-opening-notice.action";
import { PublicationFormPublishedOpenProcedureSubmission } from "../../application/domain-event-handlers/publication-form-published-open-procedure-submission";
import { PublicationFormStatusChangedSyncProcedurePublication } from "../../application/domain-event-handlers/publication-form-status-changed-sync-procedure-publication";
import { PublicationFormSubmittedSubmitToTed } from "../../application/domain-event-handlers/publication-form-submitted-submit-to-ted";
import { getProcedurePublicationList } from "../../application/get-procedure-publication-list/get-procedure-publication-list";
import { validateProcedurePublicationDraftAction } from "../../application/validate-procedure-publication-draft/validate-procedure-publication-draft.action";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { ProcedurePublicationStatus } from "../../domain/procedure-publication-status";
import { procedurePublicationTestingRepository } from "./procedure-publication-testing-repository";

const seededSettlement = settlements.all[0];
// 09:30 UTC on a summer day is 12:30 in Europe/Sofia, the zone the bound
// deadline pair is written in.
const nextYear = new Date().getFullYear() + 1;
const submissionDeadline = new Date(Date.UTC(nextYear, 5, 15, 9, 30));
const expectedInterestExpressionDeadlineDate = `${nextYear}-06-15`;
const expectedInterestExpressionDeadlineTime = "12:30";
const interestExpressionDeadlineDateKey = "BT-630(d)-Lot#0.0";
const interestExpressionDeadlineTimeKey = "BT-630(t)-Lot#0.0";
const tenderDeadlineDateKey = "BT-131(d)-Lot#0.0";
const tenderDeadlineTimeKey = "BT-131(t)-Lot#0.0";
const requestDeadlineDateKey = "BT-1311(d)-Lot#0.0";
const requestDeadlineTimeKey = "BT-1311(t)-Lot#0.0";
const onlySocialServicesSubTypes: readonly ServicesSubType[] = [
    ServicesSubType.SocialAnnex3,
];
const mixedServicesSubTypes: readonly ServicesSubType[] = [
    ServicesSubType.SocialAnnex3,
    ServicesSubType.Business,
];

async function fillValidBasicData(
    procedureId: string,
    concessionName: string,
    servicesSubTypes: readonly ServicesSubType[],
): Promise<void> {
    const result = await updateDraftBasicDataAction({
        procedureId,
        concessionName,
        concessionSubjectType: ConcessionSubjectType.Services,
        servicesSubTypes: [...servicesSubTypes],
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
        estimatedValueEur: 6_000_000,
        maxDurationMonths: 120,
        durationCanChangeByOffer: false,
        procedureType: ProcedureType.Open,
        submissionDeadline,
        awardCriteria: [{ criterionName: "Price", relativeWeight: 100 }],
        euFunded: false,
    });
    expectSuccessResult(result);
}

interface AboveThresholdProcedure {
    readonly procedureId: string;
    readonly concessionName: string;
    readonly employeeUserId: string;
}

async function createAboveThresholdProcedure(
    options: { readonly servicesSubTypes?: readonly ServicesSubType[] } = {},
): Promise<AboveThresholdProcedure> {
    const { concedentId, employeeUserId } = await createConcedent({
        organizationName: uniqueName("Light Regime Municipality"),
        concedentName: uniqueName("Light Regime Concedent"),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedentId);

    const concessionName = uniqueName("Light Regime Concession");
    const createResult = await createProcedureAction({
        concessionName,
        isAboveEuropeanThreshold: true,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(createResult);
    const { procedureId } = createResult.value;
    if (options.servicesSubTypes) {
        await fillValidBasicData(
            procedureId,
            concessionName,
            options.servicesSubTypes,
        );
    }

    return { procedureId, concessionName, employeeUserId };
}

interface DraftedOpeningNotice extends AboveThresholdProcedure {
    readonly procedurePublicationId: string;
    readonly publicationFormId: string;
}

async function createSocialServicesProcedureWithNotice(): Promise<DraftedOpeningNotice> {
    const procedure = await createAboveThresholdProcedure({
        servicesSubTypes: onlySocialServicesSubTypes,
    });
    const result = await createProcedurePublicationAction({
        procedureId: procedure.procedureId,
    });
    expectSuccessResult(result);

    return {
        ...procedure,
        procedurePublicationId: result.value.procedurePublicationId,
        publicationFormId: result.value.publicationFormId,
    };
}

// Takes the drafted notice through every publish gate up to the hand-over,
// leaving the form in Submitting.
async function submitNoticeForPublication(
    notice: DraftedOpeningNotice,
): Promise<void> {
    await attachRequiredProcedureDocuments(notice.procedureId);
    await openingDecisionTestingRepository.markSigned(notice.procedureId);

    validateMock.mockResolvedValue(passingSvrlBody());
    const validateResult = await validateProcedurePublicationDraftAction({
        procedurePublicationId: notice.procedurePublicationId,
    });
    expectSuccessResult(validateResult);
    expect(validateResult.value.passed).toBe(true);

    submitMock.mockResolvedValue(acceptedSubmitResponse());
    const publishResult = await publishProcedureAction({
        procedureId: notice.procedureId,
    });
    expectSuccessResult(publishResult);
    if (publishResult.value.outcome !== "submitted") {
        throw new Error("Expected the publish to schedule a submission.");
    }
}

// Drives the notice through the TED hand-over and publication, mirroring the
// published status onto the link row as the published-event handlers do, and
// returns the number TED assigned.
async function publishNoticeThroughTed(
    notice: DraftedOpeningNotice,
): Promise<{ readonly tedPublicationNumber: string }> {
    await submitNoticeForPublication(notice);

    const submittedEvent = capturedDomainEvents.find(
        (event) =>
            event.type === PublicationFormSubmittedEvent.type &&
            event.payload.publicationFormId === notice.publicationFormId,
    );
    if (!submittedEvent) {
        throw new Error("Expected a publication-form-submitted event.");
    }
    await PublicationFormSubmittedSubmitToTed.handle(
        PublicationFormSubmittedEvent.create({
            publicationFormId: notice.publicationFormId,
            submissionId: String(submittedEvent.payload.submissionId),
        }),
    );
    const submission = await procedureTestingRepository.findLatestSubmission(
        notice.publicationFormId,
    );
    const tedSubmissionId = expectSubmittedExternalId(submission);

    const tedPublicationNumber = uniqueName("PUB").replace(/\s+/g, "");
    mockNoticeStatusFor(
        tedSubmissionId,
        noticeStatusResponse("PUBLISHED", tedPublicationNumber),
    );
    await publicationFormService.checkPendingPublications([
        notice.publicationFormId,
    ]);

    const publishedEvent = capturedDomainEvents.find(
        (event) =>
            event.type === PublicationFormStatusChangedEvent.type &&
            event.payload.publicationFormId === notice.publicationFormId &&
            event.payload.status === PublicationFormStatus.Published,
    );
    if (!publishedEvent) {
        throw new Error("Expected a published status-changed event.");
    }
    const event =
        publishedEvent as unknown as PublicationFormStatusChangedEvent;
    await PublicationFormPublishedOpenProcedureSubmission.handle(event);
    await PublicationFormStatusChangedSyncProcedurePublication.handle(event);

    const procedure = await procedureTestingRepository.findById(
        notice.procedureId,
    );
    if (procedure?.status !== ProcedureStatus.Open) {
        throw new Error("Expected the procedure to be open for submission.");
    }

    return { tedPublicationNumber };
}

beforeEach(() => {
    validateMock.mockReset();
    submitMock.mockReset();
    noticeStatusMock.mockReset();
});

describe("createProcedurePublicationAction", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("mints an only-social services procedure's notice on the prior information notice with the interest-expression deadline bound", async () => {
            // Arrange
            const { procedureId } = await createAboveThresholdProcedure({
                servicesSubTypes: onlySocialServicesSubTypes,
            });

            // Act
            const result = await createProcedurePublicationAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    result.value.procedurePublicationId,
                );
            expect(link?.kind).toBe(ProcedurePublicationKind.ConcessionNotice);
            expect(link?.formKey).toBe(
                TedPublicationFormKey.PriorInformationNotice,
            );
            const form =
                await procedurePublicationTestingRepository.findFormById(
                    result.value.publicationFormId,
                );
            expect(form?.formKey).toBe(
                TedPublicationFormKey.PriorInformationNotice,
            );
            const answers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    result.value.publicationFormId,
                );
            expect(answers?.values[interestExpressionDeadlineDateKey]).toBe(
                expectedInterestExpressionDeadlineDate,
            );
            expect(answers?.values[interestExpressionDeadlineTimeKey]).toBe(
                expectedInterestExpressionDeadlineTime,
            );
            expect(answers?.values[tenderDeadlineDateKey]).toBeUndefined();
            expect(answers?.values[tenderDeadlineTimeKey]).toBeUndefined();
            expect(answers?.values[requestDeadlineDateKey]).toBeUndefined();
            expect(answers?.values[requestDeadlineTimeKey]).toBeUndefined();
            const list = await getProcedurePublicationList(procedureId);
            expectSuccessResult(list);
            const [notice] = list.value.publications;
            expect(notice?.formTitleKeyword).toBe(
                str.procedures.publication.formNames.tedPinCfcSocial14,
            );
            expect(notice?.isDeletable).toBe(true);
        });

        it("mints a mixed services procedure's notice on the concession notice when that form is chosen", async () => {
            // Arrange
            const { procedureId } = await createAboveThresholdProcedure({
                servicesSubTypes: mixedServicesSubTypes,
            });
            const chosenFormKey = TedPublicationFormKey.ConcessionNotice;

            // Act
            const result = await createProcedurePublicationAction({
                procedureId,
                formKey: chosenFormKey,
            });

            // Assert
            expectSuccessResult(result);
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    result.value.procedurePublicationId,
                );
            expect(link?.kind).toBe(ProcedurePublicationKind.ConcessionNotice);
            expect(link?.formKey).toBe(chosenFormKey);
            const form =
                await procedurePublicationTestingRepository.findFormById(
                    result.value.publicationFormId,
                );
            expect(form?.formKey).toBe(chosenFormKey);
        });
    });

    describe("failure", () => {
        it("rejects an above-threshold notice while the subject is unanswered", async () => {
            // Arrange
            const { procedureId } = await createAboveThresholdProcedure();

            // Act
            const result = await createProcedurePublicationAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.openingNoticeSubjectMissing,
            );
            expect(
                await procedureTestingRepository.findProcedurePublication(
                    procedureId,
                ),
            ).toBeNull();
        });

        it("rejects a mixed services subject without a form choice", async () => {
            // Arrange
            const { procedureId } = await createAboveThresholdProcedure({
                servicesSubTypes: mixedServicesSubTypes,
            });

            // Act
            const result = await createProcedurePublicationAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.openingNoticeFormChoiceMissing,
            );
            expect(
                await procedureTestingRepository.findProcedurePublication(
                    procedureId,
                ),
            ).toBeNull();
        });

        it("rejects a form the routing did not offer for a mixed services subject", async () => {
            // Arrange
            const { procedureId } = await createAboveThresholdProcedure({
                servicesSubTypes: mixedServicesSubTypes,
            });
            const unofferedFormKey =
                BgPublicationFormKey.ProcedureOpeningNotice;

            // Act
            const result = await createProcedurePublicationAction({
                procedureId,
                formKey: unofferedFormKey,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.openingNoticeFormNotApplicable,
            );
            expect(
                await procedureTestingRepository.findProcedurePublication(
                    procedureId,
                ),
            ).toBeNull();
        });
    });
});

describe("getProcedurePublicationList", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("offers the regime choice between both Official Journal forms for a mixed services subject", async () => {
            // Arrange
            const { procedureId } = await createAboveThresholdProcedure({
                servicesSubTypes: mixedServicesSubTypes,
            });

            // Act
            const list = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(list);
            expect(list.value.openingNoticeAvailability).toEqual({
                kind: "requiresRegimeChoice",
                candidateFormKeys: [
                    TedPublicationFormKey.PriorInformationNotice,
                    TedPublicationFormKey.ConcessionNotice,
                ],
            });
            expect(list.value.publications).toHaveLength(0);
        });
    });
});

describe("createProcedureCorrigendumAction", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("corrects a prior information notice published through TED on the same form", async () => {
            // Arrange
            const notice = await createSocialServicesProcedureWithNotice();
            const { tedPublicationNumber } =
                await publishNoticeThroughTed(notice);
            const amendmentResult = await createProcedureAmendmentAction({
                procedureId: notice.procedureId,
            });
            expectSuccessResult(amendmentResult);
            const { amendmentId } = amendmentResult.value;

            // Act
            const result = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });

            // Assert
            expectSuccessResult(result);
            const publishedNotice =
                await procedurePublicationTestingRepository.findLinkById(
                    notice.procedurePublicationId,
                );
            expect(publishedNotice?.status).toBe(
                ProcedurePublicationStatus.Published,
            );
            expect(publishedNotice?.publicationNumber).toBe(
                tedPublicationNumber,
            );
            const corrigendum =
                await procedurePublicationTestingRepository.findLinkById(
                    result.value.procedurePublicationId,
                );
            expect(corrigendum?.kind).toBe(
                ProcedurePublicationKind.Corrigendum,
            );
            expect(corrigendum?.formKey).toBe(
                TedPublicationFormKey.PriorInformationNotice,
            );
            expect(corrigendum?.correctsPublicationId).toBe(
                notice.procedurePublicationId,
            );
            const list = await getProcedurePublicationList(amendmentId);
            expectSuccessResult(list);
            const listedCorrigendum = list.value.publications.find(
                (publication) =>
                    publication.procedurePublicationId ===
                    result.value.procedurePublicationId,
            );
            expect(listedCorrigendum?.formTitleKeyword).toBe(
                str.procedures.publication.formNames
                    .tedPinCfcSocial14Corrigendum,
            );
        });
    });
});

describe("deleteProcedureOpeningNoticeAction", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("removes the drafted notice with its form and logs the deletion", async () => {
            // Arrange
            const {
                procedureId,
                procedurePublicationId,
                publicationFormId,
                employeeUserId,
            } = await createSocialServicesProcedureWithNotice();

            // Act
            const result = await deleteProcedureOpeningNoticeAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            expect(
                await procedurePublicationTestingRepository.findLinkById(
                    procedurePublicationId,
                ),
            ).toBeNull();
            expect(
                await procedurePublicationTestingRepository.findFormById(
                    publicationFormId,
                ),
            ).toBeNull();
            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.deleteProcedureOpeningNotice,
                        contextKey: "procedureId",
                        contextValue: procedureId,
                    },
                );
            expect(logEntry?.moduleType).toBe(
                applicationLogModuleType.procedure,
            );
            expect(logEntry?.createdByUserId).toBe(employeeUserId);
            expect(logEntry?.context).toEqual({
                procedureId,
                procedurePublicationId,
                formKey: TedPublicationFormKey.PriorInformationNotice,
            });
        });
    });

    describe("failure", () => {
        it("rejects deleting the notice once it has been submitted for publication", async () => {
            // Arrange
            const notice = await createSocialServicesProcedureWithNotice();
            await submitNoticeForPublication(notice);

            // Act
            const result = await deleteProcedureOpeningNoticeAction({
                procedureId: notice.procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.openingNoticeNotDeletable,
            );
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    notice.procedurePublicationId,
                );
            expect(link?.formKey).toBe(
                TedPublicationFormKey.PriorInformationNotice,
            );
            const form =
                await procedurePublicationTestingRepository.findFormById(
                    notice.publicationFormId,
                );
            expect(form?.status).toBe(PublicationFormStatus.Submitting);
        });
    });
});

describe("updateDraftBasicDataAction", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("saves the basic data while the drafted notice exists when the sub-types are restated unchanged", async () => {
            // Arrange
            const { procedureId } =
                await createSocialServicesProcedureWithNotice();
            const renamedConcession = uniqueName("Light Regime Renamed");

            // Act
            const result = await updateDraftBasicDataAction({
                procedureId,
                concessionName: renamedConcession,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [...onlySocialServicesSubTypes],
            });

            // Assert
            expectSuccessResult(result);
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.concessionName).toBe(renamedConcession);
            expect(procedure?.servicesSubTypes).toEqual(
                onlySocialServicesSubTypes,
            );
        });

        it("accepts changed services sub-types once the drafted notice is deleted", async () => {
            // Arrange
            const { procedureId, concessionName } =
                await createSocialServicesProcedureWithNotice();
            const deleteResult = await deleteProcedureOpeningNoticeAction({
                procedureId,
            });
            expectSuccessResult(deleteResult);
            const freedServicesSubTypes = mixedServicesSubTypes;

            // Act
            const result = await updateDraftBasicDataAction({
                procedureId,
                concessionName,
                servicesSubTypes: [...freedServicesSubTypes],
            });

            // Assert
            expectSuccessResult(result);
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.servicesSubTypes).toEqual(freedServicesSubTypes);
        });
    });

    describe("failure", () => {
        it("rejects changing the services sub-types while the drafted notice exists", async () => {
            // Arrange
            const { procedureId, concessionName } =
                await createSocialServicesProcedureWithNotice();
            const changedServicesSubTypes = [ServicesSubType.Business];

            // Act
            const result = await updateDraftBasicDataAction({
                procedureId,
                concessionName,
                servicesSubTypes: changedServicesSubTypes,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["servicesSubTypes"]],
            });
            expect(
                result.error.issues?.find(
                    (issue) => issue.path[0] === "servicesSubTypes",
                )?.messageKeyword,
            ).toBe(str.procedures.errors.subjectLockedByOpeningNotice);
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.servicesSubTypes).toEqual(
                onlySocialServicesSubTypes,
            );
        });

        it("rejects changing the services sub-types of an above-threshold procedure's amendment, whose basic data reports the subject locked", async () => {
            // Arrange
            const notice = await createSocialServicesProcedureWithNotice();
            await publishNoticeThroughTed(notice);
            const amendmentResult = await createProcedureAmendmentAction({
                procedureId: notice.procedureId,
            });
            expectSuccessResult(amendmentResult);
            const { amendmentId } = amendmentResult.value;
            const changedServicesSubTypes = [ServicesSubType.Business];

            // Act
            const result = await updateDraftBasicDataAction({
                procedureId: amendmentId,
                concessionName: notice.concessionName,
                servicesSubTypes: changedServicesSubTypes,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["servicesSubTypes"]],
            });
            expect(
                result.error.issues?.find(
                    (issue) => issue.path[0] === "servicesSubTypes",
                )?.messageKeyword,
            ).toBe(str.procedures.errors.subjectLockedByOpeningNotice);
            const amendment =
                await procedureTestingRepository.findById(amendmentId);
            expect(amendment?.servicesSubTypes).toEqual(
                onlySocialServicesSubTypes,
            );
            const basicData = await getProcedureBasicData(amendmentId);
            expect(basicData?.isAmendment).toBe(true);
            expect(basicData?.isSubjectLocked).toBe(true);
        });
    });
});

describe("getProcedureAwardNoticeSource", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("reports the light regime of a published prior information notice", async () => {
            // Arrange
            const notice = await createSocialServicesProcedureWithNotice();
            const { tedPublicationNumber } =
                await publishNoticeThroughTed(notice);

            // Act
            const source = await getProcedureAwardNoticeSource(
                notice.procedureId,
            );

            // Assert
            expect(source?.openingNoticeRegime).toBe(
                ConcessionNoticeRegime.Light,
            );
            expect(source?.previousNoticePublicationNumber).toBe(
                tedPublicationNumber,
            );
        });
    });
});
