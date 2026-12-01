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
import { ConcedentUpdatedEvent } from "@/modules/core/contract";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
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
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";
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
import { createProcedureCorrigendumAction } from "../../application/create-procedure-corrigendum/create-procedure-corrigendum.action";
import { createProcedurePublicationAction } from "../../application/create-procedure-publication/create-procedure-publication.action";
import { ConcedentUpdatedSyncPublicationForms } from "../../application/domain-event-handlers/concedent-updated-sync-publication-forms";
import { PublicationFormPublishedOpenProcedureSubmission } from "../../application/domain-event-handlers/publication-form-published-open-procedure-submission";
import { PublicationFormStatusChangedSyncProcedurePublication } from "../../application/domain-event-handlers/publication-form-status-changed-sync-procedure-publication";
import { PublicationFormSubmittedSubmitToTed } from "../../application/domain-event-handlers/publication-form-submitted-submit-to-ted";
import { getProcedurePublicationView } from "../../application/get-procedure-publication";
import { getProcedurePublicationList } from "../../application/get-procedure-publication-list/get-procedure-publication-list";
import { getProcedurePublicationNav } from "../../application/get-procedure-publication-nav/get-procedure-publication-nav";
import { saveProcedurePublicationDraftAction } from "../../application/save-procedure-publication-draft/save-procedure-publication-draft.action";
import { validateProcedurePublicationDraftAction } from "../../application/validate-procedure-publication-draft/validate-procedure-publication-draft.action";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { procedurePublicationTestingRepository } from "./procedure-publication-testing-repository";

const seededSettlement = settlements.all[0];
const futureSubmissionDeadline = new Date(
    Date.now() + 365 * 24 * 60 * 60 * 1000,
);
const changeReasonDescriptionKey = "BT-762-notice#0";
const changeNoticeVersionKey = "BT-758-notice#0";
const changeReasonCodeKey = "BT-140-notice#0";
const buyerLegalTypeKey = "BT-11-Procedure-Buyer#0.0";
const buyerActivityKey = "BT-740-Procedure-Buyer#0.0";

async function fillValidBasicData(procedureId: string): Promise<void> {
    const result = await updateDraftBasicDataAction({
        procedureId,
        concessionName: uniqueName("Corrigendum Concession"),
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
    readonly concedentId: string;
    readonly organizationId: string;
    readonly noticePublicationId: string;
    readonly noticePublicationFormId: string;
}

// Drives a new procedure to OPEN through the real publish + TED
// hand-over flow, leaving the creating officer signed in. `syncNoticeLink`
// mirrors the published status onto the notice's link row exactly as both
// published-event handlers do in production; omitting it leaves the link
// unpublished, which the "no published notice" precondition relies on.
async function openProcedure(options: {
    readonly syncNoticeLink: boolean;
}): Promise<OpenProcedureResult> {
    const { concedentId, organizationId } = await createConcedent({
        organizationName: uniqueName("Corrigendum Municipality"),
        concedentName: uniqueName("Corrigendum Concedent"),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedentId);

    const createResult = await createProcedureAction({
        concessionName: uniqueName("Corrigendum Concession"),
        isAboveEuropeanThreshold: true,
        jointConcedentOrganizationIds: [],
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

    const submission = await procedureTestingRepository.findLatestSubmission(
        noticePublicationFormId,
    );
    if (submission?.status !== "submitted" || !submission.externalId) {
        throw new Error("Expected a submission awaiting publication.");
    }

    const tedPublicationNumber = uniqueName("PUB").replace(/\s+/g, "");
    mockNoticeStatusFor(
        submission.externalId,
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
    if (options.syncNoticeLink) {
        await PublicationFormStatusChangedSyncProcedurePublication.handle(
            event,
        );
    }

    const procedure = await procedureTestingRepository.findById(procedureId);
    if (procedure?.status !== ProcedureStatus.Open) {
        throw new Error("Expected the procedure to be open for submission.");
    }

    return {
        procedureId,
        concedentId,
        organizationId,
        noticePublicationId,
        noticePublicationFormId,
    };
}

async function openAmendment(): Promise<{
    readonly amendmentId: string;
    readonly concedentId: string;
    readonly organizationId: string;
    readonly noticePublicationId: string;
    readonly noticePublicationFormId: string;
}> {
    const {
        procedureId,
        concedentId,
        organizationId,
        noticePublicationId,
        noticePublicationFormId,
    } = await openProcedure({ syncNoticeLink: true });
    const amendmentResult = await createProcedureAmendmentAction({
        procedureId,
    });
    expectSuccessResult(amendmentResult);

    return {
        amendmentId: amendmentResult.value.amendmentId,
        concedentId,
        organizationId,
        noticePublicationId,
        noticePublicationFormId,
    };
}

beforeEach(() => {
    validateMock.mockReset();
    submitMock.mockReset();
    noticeStatusMock.mockReset();
});

describe("createProcedureCorrigendumAction", () => {
    describe("success", () => {
        it("corrects the legacy TED notice of a migrated procedure that has no published notice", async () => {
            // Arrange
            const legacyOjsNumber = "2025/S 123-456789";
            const legacyTedPublicationNumber = "456789-2025";
            const { concedentId } = await createConcedent({
                organizationName: uniqueName("Legacy Corrigendum Municipality"),
                concedentName: uniqueName("Legacy Corrigendum Concedent"),
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedentId);
            const createResult = await createProcedureAction({
                concessionName: uniqueName("Legacy Corrigendum Concession"),
                isAboveEuropeanThreshold: true,
                jointConcedentOrganizationIds: [],
            });
            expectSuccessResult(createResult);
            const { procedureId } = createResult.value;
            await fillValidBasicData(procedureId);
            await procedureTestingRepository.markOpenForSubmission(procedureId);
            await procedureTestingRepository.setStatusAndSubmissionDeadline(
                procedureId,
                ProcedureStatus.Open,
                futureSubmissionDeadline,
            );
            await procedureTestingRepository.stampMigrated(procedureId);
            await procedureTestingRepository.stampBasicDataEnriched(
                procedureId,
            );
            await procedureTestingRepository.stampLegacyOjsNumber(
                procedureId,
                legacyOjsNumber,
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
            expectSuccessResult(result);
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    result.value.procedurePublicationId,
                );
            expect(link?.kind).toBe(ProcedurePublicationKind.Corrigendum);
            expect(link?.correctsPublicationId).toBeNull();
            const answers = link
                ? await procedurePublicationTestingRepository.findFormAnswers(
                      link.publicationFormId,
                  )
                : null;
            expect(answers?.values[changeReasonCodeKey]).toBe("cor-buy");
            expect(answers?.values[changeNoticeVersionKey]).toBe(
                legacyTedPublicationNumber,
            );
            expect(answers?.values[buyerLegalTypeKey]).toBe("body-pl");
            expect(answers?.values[buyerActivityKey]).toBe("cont-ent");
        });

        it("creates a corrigendum that references the published notice with a seeded change section", async () => {
            // Arrange
            const {
                amendmentId,
                noticePublicationId,
                noticePublicationFormId,
            } = await openAmendment();
            const previousNotice =
                await publicationFormService.getPublishedNoticeReference(
                    noticePublicationFormId,
                );
            if (!previousNotice) {
                throw new Error(
                    "Expected the published notice to carry a reference.",
                );
            }
            const expectedChangeReference = `${previousNotice.noticeIdentifier}-01`;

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
            expect(link?.kind).toBe(ProcedurePublicationKind.Corrigendum);
            expect(link?.procedureId).toBe(amendmentId);
            expect(link?.correctsPublicationId).toBe(noticePublicationId);
            const outline = await publicationFormService.getFormOutline(
                link?.publicationFormId ?? "",
            );
            expectSuccessResult(outline);
            expect(result.value.firstSectionId).toBe(
                outline.value.sections[0]?.id,
            );
            const answers = link
                ? await procedurePublicationTestingRepository.findFormAnswers(
                      link.publicationFormId,
                  )
                : null;
            expect(answers?.values[changeReasonCodeKey]).toBe("cor-buy");
            expect(answers?.values[changeNoticeVersionKey]).toBe(
                expectedChangeReference,
            );
        });

        it("chains a new corrigendum off the most recent published corrigendum, carrying its answers forward", async () => {
            // Arrange
            const additionalInfoKey = "BT-88-Procedure#0";
            const { procedureId, noticePublicationId } = await openProcedure({
                syncNoticeLink: true,
            });
            const priorCorrigendumNoticeIdentifier =
                globalThis.crypto.randomUUID();
            const carriedForwardValue = uniqueName("Carried procedure info");
            const priorCorrigendum =
                await procedurePublicationTestingRepository.insertPublishedCorrigendum(
                    {
                        procedureId,
                        correctsPublicationId: noticePublicationId,
                        noticeIdentifier: priorCorrigendumNoticeIdentifier,
                        answers: {
                            formKey: "ted:cn-19",
                            providerVersion: "1.14.0",
                            values: {
                                [additionalInfoKey]: carriedForwardValue,
                            },
                            repeatableInstances: {},
                        },
                    },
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
            expectSuccessResult(result);
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    result.value.procedurePublicationId,
                );
            expect(link?.correctsPublicationId).toBe(priorCorrigendum.id);
            expect(link?.correctsPublicationId).not.toBe(noticePublicationId);
            const answers = link
                ? await procedurePublicationTestingRepository.findFormAnswers(
                      link.publicationFormId,
                  )
                : null;
            // The change reference points at the prior corrigendum...
            expect(answers?.values[changeNoticeVersionKey]).toBe(
                `${priorCorrigendumNoticeIdentifier}-01`,
            );
            // ...and the prior corrigendum's answers carried forward.
            expect(answers?.values[additionalInfoKey]).toBe(
                carriedForwardValue,
            );
        });

        it("returns the existing corrigendum when one already exists", async () => {
            // Arrange
            const { amendmentId } = await openAmendment();
            const firstResult = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });
            expectSuccessResult(firstResult);

            // Act
            const secondResult = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });

            // Assert
            expectSuccessResult(secondResult);
            expect(secondResult.value.procedurePublicationId).toBe(
                firstResult.value.procedurePublicationId,
            );
        });
    });

    describe("failure", () => {
        it("rejects creating a corrigendum for a procedure that is not an amendment", async () => {
            // Arrange
            const { procedureId } = await openProcedure({
                syncNoticeLink: true,
            });

            // Act
            const result = await createProcedureCorrigendumAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notAnAmendment,
            );
        });

        it("rejects creating a corrigendum before the notice is published", async () => {
            // Arrange
            const { procedureId } = await openProcedure({
                syncNoticeLink: false,
            });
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

        it("forbids an employee of another organization from creating a corrigendum", async () => {
            // Arrange
            const { amendmentId } = await openAmendment();
            // Switches the signed-in officer to an unrelated organization.
            await createConcedent({
                organizationName: uniqueName(
                    "Corrigendum Foreign Municipality",
                ),
                concedentName: uniqueName("Corrigendum Foreign Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                createProcedureCorrigendumAction({ procedureId: amendmentId }),
            ).rejects.toThrow();
        });
    });
});

describe("saveProcedurePublicationDraftAction", () => {
    describe("success", () => {
        it("persists edits to the corrigendum change section while keeping the seeded reference", async () => {
            // Arrange
            const { amendmentId } = await openAmendment();
            const createResult = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });
            expectSuccessResult(createResult);
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    createResult.value.procedurePublicationId,
                );
            if (!link) {
                throw new Error("Expected the corrigendum link to exist.");
            }
            const currentAnswers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    link.publicationFormId,
                );
            if (!currentAnswers) {
                throw new Error(
                    "Expected the corrigendum form to have answers.",
                );
            }
            const changeReasonDescription =
                "Corrected estimated concession value.";

            // Act
            const saveResult = await saveProcedurePublicationDraftAction({
                procedurePublicationId:
                    createResult.value.procedurePublicationId,
                answers: {
                    ...currentAnswers,
                    values: {
                        ...currentAnswers.values,
                        [changeReasonDescriptionKey]: changeReasonDescription,
                    },
                },
            });

            // Assert
            expectSuccessResult(saveResult);
            const savedAnswers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    link.publicationFormId,
                );
            expect(savedAnswers?.values[changeReasonDescriptionKey]).toBe(
                changeReasonDescription,
            );
            expect(savedAnswers?.values[changeReasonCodeKey]).toBe("cor-buy");
            expect(savedAnswers?.values[changeNoticeVersionKey]).toBeDefined();
        });

        // The reference identifying which notice a corrigendum corrects travels
        // into the XML sent to TED, so it is re-derived server-side from the
        // column the corrigendum was created with rather than trusted from the
        // answers posted back.
        it("re-applies the corrected reference a save tried to rewrite", async () => {
            // Arrange
            const { amendmentId, noticePublicationFormId } =
                await openAmendment();
            const previousNotice =
                await publicationFormService.getPublishedNoticeReference(
                    noticePublicationFormId,
                );
            if (!previousNotice) {
                throw new Error(
                    "Expected the published notice to carry a reference.",
                );
            }
            const expectedChangeReference = `${previousNotice.noticeIdentifier}-01`;
            const createResult = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });
            expectSuccessResult(createResult);
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    createResult.value.procedurePublicationId,
                );
            if (!link) {
                throw new Error("Expected the corrigendum link to exist.");
            }
            const currentAnswers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    link.publicationFormId,
                );
            if (!currentAnswers) {
                throw new Error(
                    "Expected the corrigendum form to have answers.",
                );
            }

            // Act
            const saveResult = await saveProcedurePublicationDraftAction({
                procedurePublicationId:
                    createResult.value.procedurePublicationId,
                answers: {
                    ...currentAnswers,
                    values: {
                        ...currentAnswers.values,
                        [changeNoticeVersionKey]: "someone-elses-notice-01",
                    },
                },
            });

            // Assert
            expectSuccessResult(saveResult);
            const savedAnswers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    link.publicationFormId,
                );
            expect(savedAnswers?.values[changeNoticeVersionKey]).toBe(
                expectedChangeReference,
            );
        });
    });
});

describe("validateProcedurePublicationDraftAction", () => {
    describe("success", () => {
        it("returns a validation report for the corrigendum with its change section serialized", async () => {
            // Arrange
            const { amendmentId } = await openAmendment();
            const createResult = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });
            expectSuccessResult(createResult);
            // Clears the notice validation the open flow performed, so the count
            // below reflects only the corrigendum's own validation call.
            validateMock.mockClear();
            validateMock.mockResolvedValue(passingSvrlBody());

            // Act
            const result = await validateProcedurePublicationDraftAction({
                procedurePublicationId:
                    createResult.value.procedurePublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.passed).toBe(true);
            expect(validateMock).toHaveBeenCalledTimes(1);
        });
    });
});

describe("getProcedurePublicationList", () => {
    describe("success", () => {
        it("offers the create-corrigendum affordance on an amendment with a published notice and no corrigendum yet", async () => {
            // Arrange
            const { amendmentId } = await openAmendment();

            // Act
            const list = await getProcedurePublicationList(amendmentId);

            // Assert
            expectSuccessResult(list);
            expect(list.value.isAmendment).toBe(true);
            expect(list.value.canCreateCorrigendum).toBe(true);
            expect(list.value.publications).toHaveLength(1);
        });

        it("lists the created corrigendum and withdraws the affordance once one exists", async () => {
            // Arrange
            const { amendmentId } = await openAmendment();
            const createResult = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });
            expectSuccessResult(createResult);

            // Act
            const list = await getProcedurePublicationList(amendmentId);

            // Assert
            expectSuccessResult(list);
            expect(list.value.canCreateCorrigendum).toBe(false);
            const corrigendum = list.value.publications.find(
                (publication) =>
                    publication.kind === ProcedurePublicationKind.Corrigendum,
            );
            expect(corrigendum?.procedurePublicationId).toBe(
                createResult.value.procedurePublicationId,
            );
            expect(corrigendum?.formTitleKeyword).toBe(
                str.procedures.publication.formNames.tedCn19Corrigendum,
            );
            expect(corrigendum?.status).toBe(PublicationFormStatus.Draft);
        });
    });
});

describe("getProcedurePublicationView", () => {
    describe("success", () => {
        it("opens the amendment's own corrigendum by its publication id", async () => {
            // Arrange
            const { amendmentId } = await openAmendment();
            const createResult = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });
            expectSuccessResult(createResult);
            const corrigendumPublicationId =
                createResult.value.procedurePublicationId;

            // Act
            const view = await getProcedurePublicationView(
                amendmentId,
                corrigendumPublicationId,
            );

            // Assert
            expectSuccessResult(view);
            expect(view.value.publication?.procedurePublicationId).toBe(
                corrigendumPublicationId,
            );
        });

        it("returns no publication for an id owned by an unrelated procedure", async () => {
            // Arrange
            const { amendmentId } = await openAmendment();
            const unrelatedCreateResult = await createProcedureAction({
                concessionName: uniqueName("Unrelated Concession"),
                isAboveEuropeanThreshold: true,
                jointConcedentOrganizationIds: [],
            });
            expectSuccessResult(unrelatedCreateResult);
            await fillValidBasicData(unrelatedCreateResult.value.procedureId);
            const unrelatedPublicationResult =
                await createProcedurePublicationAction({
                    procedureId: unrelatedCreateResult.value.procedureId,
                });
            expectSuccessResult(unrelatedPublicationResult);
            const unrelatedPublicationId =
                unrelatedPublicationResult.value.procedurePublicationId;

            // Act
            const view = await getProcedurePublicationView(
                amendmentId,
                unrelatedPublicationId,
            );

            // Assert
            expectSuccessResult(view);
            expect(view.value.publication).toBeNull();
        });
    });
});

describe("getProcedurePublicationNav", () => {
    describe("success", () => {
        it("lists both the notice and the amendment's corrigendum in the step navigation", async () => {
            // Arrange
            const { amendmentId } = await openAmendment();
            const createResult = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });
            expectSuccessResult(createResult);

            // Act
            const nav = await getProcedurePublicationNav(amendmentId);

            // Assert
            expect(nav).toHaveLength(2);
            const corrigendum = nav.find(
                (entry) =>
                    entry.publicationId ===
                    createResult.value.procedurePublicationId,
            );
            expect(corrigendum?.formTitleKeyword).toBe(
                str.procedures.publication.formNames.tedCn19Corrigendum,
            );
            expect(corrigendum?.sections.length ?? 0).toBeGreaterThan(0);
        });
    });
});

describe("updateDraftBasicDataAction", () => {
    describe("success", () => {
        it("re-syncs the amendment's edited basic data into its draft corrigendum", async () => {
            // Arrange
            const { amendmentId } = await openAmendment();
            const createResult = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });
            expectSuccessResult(createResult);
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    createResult.value.procedurePublicationId,
                );
            if (!link) {
                throw new Error("Expected the corrigendum link to exist.");
            }
            const renamedConcession = uniqueName(
                "Renamed Corrigendum Concession",
            );

            // Act
            const updateResult = await updateDraftBasicDataAction({
                procedureId: amendmentId,
                concessionName: renamedConcession,
            });

            // Assert
            expectSuccessResult(updateResult);
            const answers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    link.publicationFormId,
                );
            expect(answers?.values["BT-21-Procedure#0"]).toBe(
                renamedConcession,
            );
            expect(answers?.values["BT-21-Lot#0.0"]).toBe(renamedConcession);
        });
    });
});

describe("ConcedentUpdatedSyncPublicationForms", () => {
    describe("success", () => {
        it("re-syncs updated concedent data into the amendment's draft corrigendum", async () => {
            // Arrange
            const { amendmentId, concedentId, organizationId } =
                await openAmendment();
            const createResult = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });
            expectSuccessResult(createResult);
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    createResult.value.procedurePublicationId,
                );
            if (!link) {
                throw new Error("Expected the corrigendum link to exist.");
            }
            const updatedEmail = uniqueEmail("corrigendum-concedent-sync");
            await fillConcedentContactDetails(concedentId, {
                email: updatedEmail,
            });

            // Act
            await ConcedentUpdatedSyncPublicationForms.handle(
                ConcedentUpdatedEvent.create({ concedentId, organizationId }),
            );

            // Assert
            const answers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    link.publicationFormId,
                );
            expect(answers?.values["BT-506-Organization-Company#0.0"]).toBe(
                updatedEmail,
            );
        });
    });
});
