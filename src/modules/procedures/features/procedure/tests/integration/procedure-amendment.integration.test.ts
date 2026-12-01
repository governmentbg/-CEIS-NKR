import { beforeEach, describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    cpvCodes,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import type { ListQueryParams } from "@/building-blocks/domain/pagination";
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
    ProcedureDocumentStatus,
    ProcedureDocumentType,
    updateProcedureDocumentCurrentVersionAction,
    updateProcedureDocumentDescriptionAction,
    updateProcedureDocumentStatusAction,
} from "../../../procedure-documents";
import { procedureDocumentTestingRepository } from "../../../procedure-documents/tests/integration/procedure-document-testing-repository";
import {
    createProcedureCorrigendumAction,
    createProcedurePublicationAction,
} from "../../../procedure-publication";
import { PublicationFormPublishedOpenProcedureSubmission } from "../../../procedure-publication/application/domain-event-handlers/publication-form-published-open-procedure-submission";
import { PublicationFormStatusChangedSyncProcedurePublication } from "../../../procedure-publication/application/domain-event-handlers/publication-form-status-changed-sync-procedure-publication";
import { PublicationFormSubmittedSubmitToTed } from "../../../procedure-publication/application/domain-event-handlers/publication-form-submitted-submit-to-ted";
import { getProcedurePublicationView } from "../../../procedure-publication/application/get-procedure-publication";
import { getProcedurePublicationList } from "../../../procedure-publication/application/get-procedure-publication-list/get-procedure-publication-list";
import { getProcedurePublicationNav } from "../../../procedure-publication/application/get-procedure-publication-nav/get-procedure-publication-nav";
import { validateProcedurePublicationDraftAction } from "../../../procedure-publication/application/validate-procedure-publication-draft/validate-procedure-publication-draft.action";
import { procedurePublicationTestingRepository } from "../../../procedure-publication/tests/integration/procedure-publication-testing-repository";
import { createProcedureAction } from "../../application/create-procedure/create-procedure.action";
import { createProcedureAmendmentAction } from "../../application/create-procedure-amendment/create-procedure-amendment.action";
import { discardProcedureAmendmentAction } from "../../application/discard-procedure-amendment/discard-procedure-amendment.action";
import { publishProcedureAction } from "../../application/publish-procedure/publish-procedure.action";
import { publishProcedureAmendmentAction } from "../../application/publish-procedure-amendment/publish-procedure-amendment.action";
import { updateDraftBasicDataAction } from "../../application/update-draft-basic-data/update-draft-basic-data.action";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { ProcedureStatus } from "../../domain/procedure-status";
import { ProcedureType } from "../../domain/procedure-type";
import { ServicesSubType } from "../../domain/services-sub-type";
import type {
    ProcedureListQuery,
    ProcedureSortColumn,
} from "../../infrastructure/models/procedure-read-models";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";
import { procedureTestingRepository } from "./procedure-testing-repository";

const seededSettlement = settlements.all[0];
const futureSubmissionDeadline = new Date(
    Date.now() + 365 * 24 * 60 * 60 * 1000,
);

// Every optional field is populated with a distinct, valid, non-default value so
// the amendment-copy assertion proves each field is carried over (a field left
// at its default would pass a copy check even if it were dropped).
async function fillValidBasicData(procedureId: string): Promise<void> {
    const result = await updateDraftBasicDataAction({
        procedureId,
        concessionName: uniqueName("Amendment Concession"),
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

// Drives a brand-new procedure all the way to OPEN through the real
// publish flow and the TED hand-over, leaving the creating officer signed in.
// Only an open procedure can be amended, so every amendment scenario starts
// here.
async function openProcedure(
    jointConcedentOrganizationIds: string[] = [],
): Promise<{
    procedureId: string;
    organizationId: string;
    noticePublicationId: string;
    noticePublicationFormId: string;
}> {
    const { concedentId, organizationId } = await createConcedent({
        organizationName: uniqueName("Amendment Municipality"),
        concedentName: uniqueName("Amendment Roads Concedent"),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedentId);

    const createResult = await createProcedureAction({
        concessionName: uniqueName("Amendment Concession"),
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
    await openingDecisionTestingRepository.markSigned(procedureId);

    validateMock.mockResolvedValue(passingSvrlBody());
    const validateResult = await validateProcedurePublicationDraftAction({
        procedurePublicationId:
            createPublicationResult.value.procedurePublicationId,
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
    const publicationFormId = String(submittedEvent.payload.publicationFormId);
    await PublicationFormSubmittedSubmitToTed.handle(
        PublicationFormSubmittedEvent.create({
            publicationFormId,
            submissionId: String(submittedEvent.payload.submissionId),
        }),
    );

    const submission =
        await procedureTestingRepository.findLatestSubmission(
            publicationFormId,
        );
    const externalId = expectSubmittedExternalId(submission);

    const tedPublicationNumber = uniqueName("PUB").replace(/\s+/g, "");
    mockNoticeStatusFor(
        externalId,
        noticeStatusResponse("PUBLISHED", tedPublicationNumber),
    );
    await publicationFormService.checkPendingPublications([publicationFormId]);

    const publishedEvent = capturedDomainEvents.find(
        (event) =>
            event.type === PublicationFormStatusChangedEvent.type &&
            event.payload.publicationFormId === publicationFormId &&
            event.payload.status === PublicationFormStatus.Published,
    );
    if (!publishedEvent) {
        throw new Error("Expected a published status-changed event.");
    }
    const publishedStatusEvent =
        publishedEvent as unknown as PublicationFormStatusChangedEvent;
    await PublicationFormPublishedOpenProcedureSubmission.handle(
        publishedStatusEvent,
    );
    // Mirror the published status onto the notice link exactly as production
    // does, so an amendment can create a corrigendum off the published notice.
    await PublicationFormStatusChangedSyncProcedurePublication.handle(
        publishedStatusEvent,
    );

    const procedure = await procedureTestingRepository.findById(procedureId);
    if (procedure?.status !== ProcedureStatus.Open) {
        throw new Error("Expected the procedure to be open for submission.");
    }

    return {
        procedureId,
        organizationId,
        noticePublicationId:
            createPublicationResult.value.procedurePublicationId,
        noticePublicationFormId: publicationFormId,
    };
}

function buildListQuery(organizationId: string): ProcedureListQuery {
    const base: ListQueryParams<ProcedureSortColumn> = {
        page: 1,
        pageSize: 50,
        order: "asc",
    };

    return { ...base, concedentOrganizationId: organizationId };
}

type ProcedureRow = NonNullable<
    Awaited<ReturnType<typeof procedureTestingRepository.findById>>
>;

// Projects a persisted procedure onto only the business columns an amendment is
// expected to copy verbatim — dropping the fields it must differ on (its own
// id, the reset-to-DRAFT status, the null publication number, the self-FK back
// to the original, and the audit stamps). Comparing this projection of the
// amendment against the original proves the full row was carried over, and
// stays honest if new columns are added later. `estimatedValueEur` is
// normalized off Prisma's Decimal so equal amounts compare equal.
function copyableFields(row: ProcedureRow) {
    const {
        id: _id,
        status: _status,
        batchId: _batchId,
        batch: _batch,
        amendmentOfProcedureId: _amendmentOfProcedureId,
        createdAt: _createdAt,
        updatedAt: _updatedAt,
        createdByUserId: _createdByUserId,
        updatedByUserId: _updatedByUserId,
        estimatedValueEur,
        ...businessFields
    } = row;

    return {
        ...businessFields,
        estimatedValueEur: estimatedValueEur?.toString() ?? null,
    };
}

beforeEach(() => {
    validateMock.mockReset();
    submitMock.mockReset();
    noticeStatusMock.mockReset();
});

describe("createProcedureAmendmentAction", () => {
    describe("success", () => {
        it("copies every field of the open procedure into a fresh draft amendment that references the original", async () => {
            // Arrange
            const { procedureId, organizationId } = await openProcedure();

            // Act
            const result = await createProcedureAmendmentAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            const original =
                await procedureTestingRepository.findById(procedureId);
            const amendment = await procedureTestingRepository.findById(
                result.value.amendmentId,
            );
            if (!original || !amendment) {
                throw new Error(
                    "Expected both the original and the amendment to be persisted.",
                );
            }
            // Every business field is carried over verbatim from the original.
            expect(copyableFields(amendment)).toEqual(copyableFields(original));
            // ...while the amendment is a fresh, isolated draft copy.
            expect(amendment.id).toBe(result.value.amendmentId);
            expect(amendment.id).not.toBe(original.id);
            expect(amendment.amendmentOfProcedureId).toBe(procedureId);
            expect(amendment.status).toBe(ProcedureStatus.Draft);
            expect(amendment.batchId).toBeNull();
            expect(amendment.concedentOrganizationId).toBe(organizationId);
            // The original is untouched: still open with its own Lot ID.
            expect(original.status).toBe(ProcedureStatus.Open);
            expect(original.batchId).not.toBeNull();
        });

        it("keeps the amendment out of the concedent procedure listing", async () => {
            // Arrange
            const { procedureId, organizationId } = await openProcedure();
            const createResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(createResult);

            // Act
            const listing = await procedureReadOnlyRepository.findAll(
                buildListQuery(organizationId),
            );

            // Assert
            const listedIds = listing.items.map((item) => item.id);
            expect(listedIds).toContain(procedureId);
            expect(listedIds).not.toContain(createResult.value.amendmentId);
        });

        it("copies each active original document onto the amendment with source back-references over the shared document blob", async () => {
            // Arrange
            const { procedureId } = await openProcedure();

            // Act
            const result = await createProcedureAmendmentAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            const originals =
                await procedureDocumentTestingRepository.findByProcedureId(
                    procedureId,
                );
            const copies =
                await procedureDocumentTestingRepository.findByProcedureId(
                    result.value.amendmentId,
                );
            expect(originals.length).toBeGreaterThan(0);
            expect(copies).toHaveLength(originals.length);

            for (const copy of copies) {
                const source = originals.find(
                    (original) =>
                        original.id === copy.sourceProcedureDocumentId,
                );
                expect(source).toBeDefined();
                expect(copy.type).toBe(source?.type);
                expect(copy.description).toBe(source?.description);
                expect(copy.isPublic).toBe(source?.isPublic);
                expect(copy.status).toBe(ProcedureDocumentStatus.Active);

                const copyEntries =
                    await procedureDocumentTestingRepository.findEntriesByProcedureDocumentId(
                        copy.id,
                    );
                const sourceEntries =
                    await procedureDocumentTestingRepository.findEntriesByProcedureDocumentId(
                        source?.id ?? "",
                    );
                const sourceActiveEntry = sourceEntries.find(
                    (entry) => entry.activeUntil === null,
                );
                expect(copyEntries).toHaveLength(1);
                const copiedEntry = copyEntries[0];
                expect(copiedEntry?.activeUntil).toBeNull();
                expect(copiedEntry?.sourceProcedureDocumentEntryId).toBe(
                    sourceActiveEntry?.id,
                );
                // The blob is shared — same document id, nothing re-uploaded.
                expect(copiedEntry?.documentId).toBe(
                    sourceActiveEntry?.documentId,
                );
            }
            // The originals themselves carry no source back-reference.
            for (const original of originals) {
                expect(original.sourceProcedureDocumentId).toBeNull();
            }
        });

        it("excludes a deleted original document from the amendment copy", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const { documentId } = await createPublicImageDocument({
                scopeId: procedureId,
            });
            const extraResult = await createProcedureDocumentAction({
                procedureId,
                documentId,
                type: ProcedureDocumentType.Other,
                description: uniqueName("Extra"),
            });
            expectSuccessResult(extraResult);
            await procedureDocumentTestingRepository.markDeleted(
                extraResult.value.procedureDocumentId,
            );
            const activeOriginalCount = (
                await procedureDocumentTestingRepository.findByProcedureId(
                    procedureId,
                )
            ).filter(
                (document) =>
                    document.status === ProcedureDocumentStatus.Active,
            ).length;

            // Act
            const result = await createProcedureAmendmentAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            const copies =
                await procedureDocumentTestingRepository.findByProcedureId(
                    result.value.amendmentId,
                );
            expect(copies).toHaveLength(activeOriginalCount);
            expect(
                copies.some(
                    (copy) =>
                        copy.sourceProcedureDocumentId ===
                        extraResult.value.procedureDocumentId,
                ),
            ).toBe(false);
        });
    });

    describe("failure", () => {
        it("rejects amending a procedure that is not live and persists no copy", async () => {
            // Arrange
            const { organizationId } = await createConcedentSignedIn();
            const createResult = await createProcedureAction({
                concessionName: uniqueName("Draft Concession"),
                isAboveEuropeanThreshold: false,
                jointConcedentOrganizationIds: [],
            });
            expectSuccessResult(createResult);
            const { procedureId } = createResult.value;

            // Act
            const result = await createProcedureAmendmentAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(
                await procedureTestingRepository.findAmendmentByOriginalProcedureId(
                    procedureId,
                ),
            ).toBeNull();
            const listing = await procedureReadOnlyRepository.findAll(
                buildListQuery(organizationId),
            );
            expect(listing.total).toBe(1);
        });

        it("rejects a second amendment when one already exists", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const firstResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(firstResult);

            // Act
            const secondResult = await createProcedureAmendmentAction({
                procedureId,
            });

            // Assert
            expectFailureResult(secondResult, { kind: failureKind.state });
            const amendment =
                await procedureTestingRepository.findAmendmentByOriginalProcedureId(
                    procedureId,
                );
            expect(amendment?.id).toBe(firstResult.value.amendmentId);
        });

        it("forbids an employee of another organization and persists no copy", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            // Switches the signed-in officer to an unrelated organization.
            await createConcedentSignedIn();

            // Act / Assert
            await expect(
                createProcedureAmendmentAction({ procedureId }),
            ).rejects.toThrow();
            expect(
                await procedureTestingRepository.findAmendmentByOriginalProcedureId(
                    procedureId,
                ),
            ).toBeNull();
        });
    });
});

describe("discardProcedureAmendmentAction", () => {
    describe("success", () => {
        it("deletes the amendment copy and returns the original procedure id", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const createResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(createResult);
            const { amendmentId } = createResult.value;

            // Act
            const result = await discardProcedureAmendmentAction({
                amendmentId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.originalProcedureId).toBe(procedureId);
            expect(
                await procedureTestingRepository.findById(amendmentId),
            ).toBeNull();
            expect(
                await procedureTestingRepository.findById(procedureId),
            ).not.toBeNull();
        });

        it("deletes a joint amendment copy along with the joint concedents it copied", async () => {
            // Arrange
            const partner = await createConcedent({
                organizationName: uniqueName("Amendment Joint Org"),
                concedentName: uniqueName("Amendment Joint Concedent"),
            });
            const jointConcedentOrganizationIds = [partner.organizationId];
            const { procedureId } = await openProcedure(
                jointConcedentOrganizationIds,
            );
            const createResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(createResult);
            const { amendmentId } = createResult.value;
            const copiedJointConcedentOrganizationIds =
                await procedureTestingRepository.findJointConcedentOrganizationIds(
                    amendmentId,
                );

            // Act
            const result = await discardProcedureAmendmentAction({
                amendmentId,
            });

            // Assert
            expectSuccessResult(result);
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

        it("frees the original to start a new amendment after discarding", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const firstResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(firstResult);
            const discardResult = await discardProcedureAmendmentAction({
                amendmentId: firstResult.value.amendmentId,
            });
            expectSuccessResult(discardResult);

            // Act
            const secondResult = await createProcedureAmendmentAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(secondResult);
            expect(secondResult.value.amendmentId).not.toBe(
                firstResult.value.amendmentId,
            );
        });

        it("deletes the amendment's draft corrigendum and its form along with the amendment copy", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const createResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(createResult);
            const { amendmentId } = createResult.value;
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
                throw new Error(
                    "Expected the corrigendum link to exist before discarding.",
                );
            }

            // Act
            const result = await discardProcedureAmendmentAction({
                amendmentId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.originalProcedureId).toBe(procedureId);
            expect(
                await procedureTestingRepository.findById(amendmentId),
            ).toBeNull();
            expect(
                await procedurePublicationTestingRepository.findLinkById(
                    corrigendumPublicationId,
                ),
            ).toBeNull();
            expect(
                await procedurePublicationTestingRepository.findFormAnswers(
                    corrigendumLink.publicationFormId,
                ),
            ).toBeNull();
            expect(
                await procedureTestingRepository.findById(procedureId),
            ).not.toBeNull();
        });

        it("deletes the amendment's copied documents and their entries along with the amendment copy", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const createResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(createResult);
            const { amendmentId } = createResult.value;
            const copies =
                await procedureDocumentTestingRepository.findByProcedureId(
                    amendmentId,
                );
            expect(copies.length).toBeGreaterThan(0);
            const copyIds = copies.map((copy) => copy.id);

            // Act
            const result = await discardProcedureAmendmentAction({
                amendmentId,
            });

            // Assert
            expectSuccessResult(result);
            expect(
                await procedureDocumentTestingRepository.findByProcedureId(
                    amendmentId,
                ),
            ).toHaveLength(0);
            for (const copyId of copyIds) {
                expect(
                    await procedureDocumentTestingRepository.findEntriesByProcedureDocumentId(
                        copyId,
                    ),
                ).toHaveLength(0);
            }
            // The original's own documents are left untouched.
            expect(
                (
                    await procedureDocumentTestingRepository.findByProcedureId(
                        procedureId,
                    )
                ).length,
            ).toBeGreaterThan(0);
            expect(
                await procedureTestingRepository.findById(amendmentId),
            ).toBeNull();
        });

        it("reclaims the blobs the discarded amendment owned and keeps the ones shared with the original", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const createResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(createResult);
            const { amendmentId } = createResult.value;
            const [copy] =
                await procedureDocumentTestingRepository.findByProcedureId(
                    amendmentId,
                );
            if (!copy) {
                throw new Error(
                    "Expected the amendment to copy the original's documents.",
                );
            }
            const [copiedEntry] =
                await procedureDocumentTestingRepository.findEntriesByProcedureDocumentId(
                    copy.id,
                );
            if (!copiedEntry) {
                throw new Error("Expected the copy to carry the active entry.");
            }
            const sharedDocumentId = copiedEntry.documentId;
            const versionAddedInAmendment = await createPublicImageDocument({
                scopeId: amendmentId,
            });
            expectSuccessResult(
                await updateProcedureDocumentCurrentVersionAction({
                    procedureDocumentId: copy.id,
                    documentId: versionAddedInAmendment.documentId,
                }),
            );
            const decision =
                await amendmentDecisionTestingRepository.findByProcedureId(
                    amendmentId,
                );
            if (!decision) {
                throw new Error(
                    "Expected the amendment to carry a decision draft.",
                );
            }
            const decisionUpload = await createPublicImageDocument({
                scopeId: decision.id,
            });

            // Act
            const result = await discardProcedureAmendmentAction({
                amendmentId,
            });

            // Assert — nothing points at the amendment's own blobs any more, so
            // they are reclaimed instead of outliving the amendment.
            expectSuccessResult(result);
            expect(
                await procedureDocumentTestingRepository.findDocumentById(
                    versionAddedInAmendment.documentId,
                ),
            ).toBeNull();
            expect(
                await amendmentDecisionTestingRepository.findDocumentById(
                    decisionUpload.documentId,
                ),
            ).toBeNull();
            // The blob the copy shared with the original's live entry is kept.
            expect(
                await procedureDocumentTestingRepository.findDocumentById(
                    sharedDocumentId,
                ),
            ).not.toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects discarding a procedure that is not an amendment and keeps it", async () => {
            // Arrange
            await createConcedentSignedIn();
            const createResult = await createProcedureAction({
                concessionName: uniqueName("Standalone Concession"),
                isAboveEuropeanThreshold: false,
                jointConcedentOrganizationIds: [],
            });
            expectSuccessResult(createResult);
            const { procedureId } = createResult.value;

            // Act
            const result = await discardProcedureAmendmentAction({
                amendmentId: procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(
                await procedureTestingRepository.findById(procedureId),
            ).not.toBeNull();
        });

        it("rejects discarding an open original that already has an amendment and keeps both", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const createResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(createResult);
            const { amendmentId } = createResult.value;

            // Act
            const result = await discardProcedureAmendmentAction({
                amendmentId: procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notAnAmendment,
            );
            expect(
                await procedureTestingRepository.findById(procedureId),
            ).not.toBeNull();
            expect(
                await procedureTestingRepository.findById(amendmentId),
            ).not.toBeNull();
        });

        it("rejects discarding an amendment whose corrigendum is pending publication and keeps it", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const createResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(createResult);
            const { amendmentId } = createResult.value;
            const corrigendumResult = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });
            expectSuccessResult(corrigendumResult);
            validateMock.mockResolvedValue(passingSvrlBody());
            const validateResult =
                await validateProcedurePublicationDraftAction({
                    procedurePublicationId:
                        corrigendumResult.value.procedurePublicationId,
                });
            expectSuccessResult(validateResult);
            await amendmentDecisionTestingRepository.markSigned(amendmentId);
            submitMock.mockResolvedValue(acceptedSubmitResponse());
            const publishResult = await publishProcedureAmendmentAction({
                procedureId: amendmentId,
            });
            expectSuccessResult(publishResult);
            expect(
                (await procedureTestingRepository.findById(amendmentId))
                    ?.status,
            ).toBe(ProcedureStatus.PendingPublication);

            // Act
            const result = await discardProcedureAmendmentAction({
                amendmentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.amendmentDiscardRequiresDraft,
            );
            expect(
                await procedureTestingRepository.findById(amendmentId),
            ).not.toBeNull();
        });

        it("forbids an employee of another organization and keeps the amendment", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const createResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(createResult);
            const { amendmentId } = createResult.value;
            // Switches the signed-in officer to an unrelated organization.
            await createConcedentSignedIn();

            // Act / Assert
            await expect(
                discardProcedureAmendmentAction({ amendmentId }),
            ).rejects.toThrow();
            expect(
                await procedureTestingRepository.findById(amendmentId),
            ).not.toBeNull();
        });

        it("rejects discarding an amendment whose corrigendum has already reached TED and keeps it", async () => {
            // Arrange
            const { procedureId, noticePublicationId } = await openProcedure();
            const createResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(createResult);
            const { amendmentId } = createResult.value;
            const publishedCorrigendum =
                await procedurePublicationTestingRepository.insertPublishedCorrigendum(
                    {
                        procedureId: amendmentId,
                        correctsPublicationId: noticePublicationId,
                        noticeIdentifier: globalThis.crypto.randomUUID(),
                        answers: {
                            formKey: "ted:cn-19",
                            providerVersion: "1.14.0",
                            values: {},
                            repeatableInstances: {},
                        },
                    },
                );

            // Act
            const result = await discardProcedureAmendmentAction({
                amendmentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.amendmentHasLivePublication,
            );
            expect(
                await procedureTestingRepository.findById(amendmentId),
            ).not.toBeNull();
            expect(
                await procedurePublicationTestingRepository.findLinkById(
                    publishedCorrigendum.id,
                ),
            ).not.toBeNull();
        });
    });
});

describe("getProcedurePublicationList", () => {
    describe("success", () => {
        it("reads the original's published notice through an amendment", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const originalList = await getProcedurePublicationList(procedureId);
            expectSuccessResult(originalList);
            const originalPublicationId =
                originalList.value.publications[0]?.procedurePublicationId;
            const createResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(createResult);

            // Act
            const amendmentList = await getProcedurePublicationList(
                createResult.value.amendmentId,
            );

            // Assert
            expectSuccessResult(amendmentList);
            expect(amendmentList.value.isAmendment).toBe(true);
            expect(amendmentList.value.publications).toHaveLength(1);
            const publication = amendmentList.value.publications[0];
            expect(publication?.procedurePublicationId).toBe(
                originalPublicationId,
            );
            expect(publication?.status).toBe(PublicationFormStatus.Published);
            expect(publication?.formTitleKeyword).toBe(
                str.procedures.publication.formNames.tedCn19,
            );
        });

        it("lists the procedure's own published notice for a non-amendment", async () => {
            // Arrange
            const { procedureId } = await openProcedure();

            // Act
            const list = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(list);
            expect(list.value.isAmendment).toBe(false);
            expect(list.value.publications).toHaveLength(1);
            expect(list.value.publications[0]?.status).toBe(
                PublicationFormStatus.Published,
            );
        });
    });
});

describe("getProcedurePublicationNav", () => {
    describe("success", () => {
        it("surfaces the original's notice in an amendment's step navigation", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const originalNav = await getProcedurePublicationNav(procedureId);
            const createResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(createResult);

            // Act
            const amendmentNav = await getProcedurePublicationNav(
                createResult.value.amendmentId,
            );

            // Assert
            expect(amendmentNav).toHaveLength(1);
            expect(amendmentNav[0]?.publicationId).toBe(
                originalNav[0]?.publicationId,
            );
            expect(amendmentNav[0]?.isAvailable).toBe(true);
            expect(amendmentNav[0]?.sections.length ?? 0).toBeGreaterThan(0);
        });
    });
});

describe("getProcedurePublicationView", () => {
    describe("success", () => {
        it("shows the original's published notice through an amendment without overlaying its edits", async () => {
            // Arrange
            const noticeConcessionNameKey = "BT-21-Procedure#0";
            const { procedureId } = await openProcedure();
            const originalView = await getProcedurePublicationView(procedureId);
            expectSuccessResult(originalView);
            const publishedConcessionName =
                originalView.value.publication?.model.answers.values[
                    noticeConcessionNameKey
                ];
            const createResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(createResult);
            const renamedAmendment = uniqueName("Renamed Amendment Concession");
            const updateResult = await updateDraftBasicDataAction({
                procedureId: createResult.value.amendmentId,
                concessionName: renamedAmendment,
            });
            expectSuccessResult(updateResult);

            // Act
            const amendmentView = await getProcedurePublicationView(
                createResult.value.amendmentId,
            );

            // Assert
            expectSuccessResult(amendmentView);
            expect(
                amendmentView.value.publication?.procedurePublicationId,
            ).toBe(originalView.value.publication?.procedurePublicationId);
            expect(
                amendmentView.value.publication?.model.answers.values[
                    noticeConcessionNameKey
                ],
            ).toBe(publishedConcessionName);
            expect(
                amendmentView.value.publication?.model.answers.values[
                    noticeConcessionNameKey
                ],
            ).not.toBe(renamedAmendment);
        });
    });
});

describe("procedure document mutations once an amendment exists", () => {
    describe("failure", () => {
        it("locks creating a document on the original", async () => {
            // Arrange
            const { procedureId } = await openProcedureWithAmendment();
            const { documentId } = await createPublicImageDocument({
                scopeId: procedureId,
            });

            // Act
            const result = await createProcedureDocumentAction({
                procedureId,
                documentId,
                type: ProcedureDocumentType.Other,
                description: uniqueName("Locked"),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.procedureDocumentsLockedByAmendment,
            );
        });

        it("locks updating the current version of an original document", async () => {
            // Arrange
            const { procedureId } = await openProcedureWithAmendment();
            const { documentId } =
                await firstActiveDocumentWithEntry(procedureId);
            const replacement = await createPublicImageDocument({
                scopeId: procedureId,
            });

            // Act
            const result = await updateProcedureDocumentCurrentVersionAction({
                procedureDocumentId: documentId,
                documentId: replacement.documentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.procedureDocumentsLockedByAmendment,
            );
        });

        it("locks updating an original document's description", async () => {
            // Arrange
            const { procedureId } = await openProcedureWithAmendment();
            const { documentId } =
                await firstActiveDocumentWithEntry(procedureId);

            // Act
            const result = await updateProcedureDocumentDescriptionAction({
                procedureDocumentId: documentId,
                description: uniqueName("Locked description"),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.procedureDocumentsLockedByAmendment,
            );
        });

        it("locks deleting an original document", async () => {
            // Arrange
            const { procedureId } = await openProcedureWithAmendment();
            const { documentId } =
                await firstActiveDocumentWithEntry(procedureId);

            // Act
            const result = await updateProcedureDocumentStatusAction({
                procedureDocumentId: documentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.procedureDocumentsLockedByAmendment,
            );
        });
    });

    describe("success", () => {
        it("allows creating a document on the amendment", async () => {
            // Arrange
            const { amendmentId } = await openProcedureWithAmendment();
            const { documentId } = await createPublicImageDocument({
                scopeId: amendmentId,
            });

            // Act
            const result = await createProcedureDocumentAction({
                procedureId: amendmentId,
                documentId,
                type: ProcedureDocumentType.Other,
                description: uniqueName("Amendment document"),
            });

            // Assert
            expectSuccessResult(result);
        });

        it("allows updating the current version of an amendment document", async () => {
            // Arrange
            const { amendmentId } = await openProcedureWithAmendment();
            const { documentId } =
                await firstActiveDocumentWithEntry(amendmentId);
            const replacement = await createPublicImageDocument({
                scopeId: amendmentId,
            });

            // Act
            const result = await updateProcedureDocumentCurrentVersionAction({
                procedureDocumentId: documentId,
                documentId: replacement.documentId,
            });

            // Assert
            expectSuccessResult(result);
        });

        it("allows updating an amendment document's description", async () => {
            // Arrange
            const { amendmentId } = await openProcedureWithAmendment();
            const { documentId } =
                await firstActiveDocumentWithEntry(amendmentId);
            const description = uniqueName("Amendment description");

            // Act
            const result = await updateProcedureDocumentDescriptionAction({
                procedureDocumentId: documentId,
                description,
            });

            // Assert
            expectSuccessResult(result);
        });

        it("allows deleting a non-required amendment document", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const { documentId } = await createPublicImageDocument({
                scopeId: procedureId,
            });
            const extraResult = await createProcedureDocumentAction({
                procedureId,
                documentId,
                type: ProcedureDocumentType.Other,
                description: uniqueName("Removable"),
            });
            expectSuccessResult(extraResult);
            const amendmentResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(amendmentResult);
            const amendmentDocuments =
                await procedureDocumentTestingRepository.findByProcedureId(
                    amendmentResult.value.amendmentId,
                );
            const amendmentOther = amendmentDocuments.find(
                (document) => document.type === ProcedureDocumentType.Other,
            );
            if (!amendmentOther) {
                throw new Error(
                    "Expected the amendment to carry a copy of the removable document.",
                );
            }

            // Act
            const result = await updateProcedureDocumentStatusAction({
                procedureDocumentId: amendmentOther.id,
            });

            // Assert
            expectSuccessResult(result);
        });
    });
});

describe("procedure document mutations on an open procedure without an amendment", () => {
    describe("failure", () => {
        it("refuses updating the current version of a document", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const { documentId } =
                await firstActiveDocumentWithEntry(procedureId);
            const replacement = await createPublicImageDocument({
                scopeId: procedureId,
            });

            // Act
            const result = await updateProcedureDocumentCurrentVersionAction({
                procedureDocumentId: documentId,
                documentId: replacement.documentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.procedureDocumentsChangeRequiresAmendment,
            );
        });

        it("refuses replacing a single-type document through a new upload", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const { documentId } = await createPublicImageDocument({
                scopeId: procedureId,
            });

            // Act
            const result = await createProcedureDocumentAction({
                procedureId,
                documentId,
                type: ProcedureDocumentType.ConcessionJustification,
                description: uniqueName("Replacement justification"),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.procedureDocumentsChangeRequiresAmendment,
            );
        });

        it("refuses updating a document's description", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const { documentId } =
                await firstActiveDocumentWithEntry(procedureId);

            // Act
            const result = await updateProcedureDocumentDescriptionAction({
                procedureDocumentId: documentId,
                description: uniqueName("Open description"),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.procedureDocumentsChangeRequiresAmendment,
            );
        });

        it("refuses deleting a document", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const { documentId } = await createPublicImageDocument({
                scopeId: procedureId,
            });
            const extraResult = await createProcedureDocumentAction({
                procedureId,
                documentId,
                type: ProcedureDocumentType.Other,
                description: uniqueName("Removable"),
            });
            expectSuccessResult(extraResult);

            // Act
            const result = await updateProcedureDocumentStatusAction({
                procedureDocumentId: extraResult.value.procedureDocumentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.procedureDocumentsChangeRequiresAmendment,
            );
        });
    });

    describe("success", () => {
        it("allows adding a new document", async () => {
            // Arrange
            const { procedureId } = await openProcedure();
            const { documentId } = await createPublicImageDocument({
                scopeId: procedureId,
            });
            const description = uniqueName("Added while open");

            // Act
            const result = await createProcedureDocumentAction({
                procedureId,
                documentId,
                type: ProcedureDocumentType.ClarificationsAndInfo,
                description,
            });

            // Assert
            expectSuccessResult(result);
            const added = await procedureDocumentTestingRepository.findById(
                result.value.procedureDocumentId,
            );
            expect(added?.procedureId).toBe(procedureId);
            expect(added?.description).toBe(description);
            expect(added?.status).toBe(ProcedureDocumentStatus.Active);
        });
    });
});

async function openProcedureWithAmendment(): Promise<{
    procedureId: string;
    amendmentId: string;
}> {
    const { procedureId } = await openProcedure();
    const amendmentResult = await createProcedureAmendmentAction({
        procedureId,
    });
    expectSuccessResult(amendmentResult);

    return { procedureId, amendmentId: amendmentResult.value.amendmentId };
}

async function firstActiveDocumentWithEntry(procedureId: string): Promise<{
    documentId: string;
    activeEntryId: string;
}> {
    const documents =
        await procedureDocumentTestingRepository.findByProcedureId(procedureId);
    const active = documents.find(
        (document) => document.status === ProcedureDocumentStatus.Active,
    );
    if (!active) {
        throw new Error("Expected an active document on the procedure.");
    }

    const entries =
        await procedureDocumentTestingRepository.findEntriesByProcedureDocumentId(
            active.id,
        );
    const activeEntry = entries.find((entry) => entry.activeUntil === null);
    if (!activeEntry) {
        throw new Error("Expected an active entry on the document.");
    }

    return {
        documentId: active.id,
        activeEntryId: activeEntry.id,
    };
}

async function createConcedentSignedIn(): Promise<{ organizationId: string }> {
    const { concedentId, organizationId } = await createConcedent({
        organizationName: uniqueName("Amendment Actor Municipality"),
        concedentName: uniqueName("Amendment Actor Concedent"),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedentId);

    return { organizationId };
}
