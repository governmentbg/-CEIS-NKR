import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { createUuid } from "@/building-blocks/domain/ids";
import { prisma } from "@/building-blocks/infrastructure/database";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    addDecisionToComplaint,
    attachBatchClosingDocument,
    confirmStateGazetteIssueOnNotice,
    createComplaintForProcedure,
    createConcedentOfficer,
    createConcessionAmendmentAction,
    createConcessionForProcedure,
    createOpenedConcessionForProcedure,
    createProcedureAmendmentAction,
    createProcedureDocument,
    createProcedureForOfficer,
    createPublishedProcedureForOfficer,
    ProcedureDocumentType,
    procedureComplaintTestingRepository,
    procedureTestingRepository,
    publicProcedureTestingRepository,
} from "@/tests/integration/public-procedure-detail-initial-data-factory";
import {
    createPublicImageDocument,
    renameConcedentProfile,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import {
    PublicComplaintDecisionType,
    PublicComplaintReviewBody,
    PublicProcedureDocumentType,
    PublicProcedurePublicationKind,
    PublicSignedDecisionKind,
} from "../../domain/public-procedure-detail-query";
import { publicProcedureDetailReadOnlyRepository } from "../../infrastructure/public-procedure-detail-read-only-repository";

const noticePublishedAt = new Date("2024-05-01T10:00:00.000Z");
const decisionDate = new Date("2024-05-02T10:00:00.000Z");
const laterDecisionDate = new Date("2024-06-02T10:00:00.000Z");
// A DATE column, so the value round-trips at UTC midnight.
const stateGazetteIssueDate = new Date("2024-05-06T00:00:00.000Z");
const signedStatus = "SIGNED";
const secondRankedSelectionKind = "SECOND_RANKED";
const draftStatus = "DRAFT";
const completedStatus = "COMPLETED";

async function createPublishedProcedure(label: string): Promise<{
    readonly procedureId: string;
    readonly concedentOrganizationId: string;
    readonly publicationNumber: string;
}> {
    const officer = await createConcedentOfficer({
        organizationName: uniqueName(`${label} Municipality`),
        concedentName: uniqueName(`${label} Concedent`),
    });
    const publicationNumber = uniqueName("121");
    const { procedureId } = await createPublishedProcedureForOfficer({
        concessionName: uniqueName(`${label} Concession`),
        publicationNumber,
        publishedAt: noticePublishedAt,
    });

    return {
        procedureId,
        concedentOrganizationId: officer.organizationId,
        publicationNumber,
    };
}

async function createCompletedPublishedProcedure(
    label: string,
): Promise<{ readonly procedureId: string }> {
    const { procedureId } = await createPublishedProcedure(label);
    await procedureTestingRepository.setStatusAndSubmissionDeadline(
        procedureId,
        completedStatus,
        null,
    );

    return { procedureId };
}

describe("publicProcedureDetailReadOnlyRepository.findDetailById", () => {
    describe("success", () => {
        it("returns null for a draft procedure", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("Detail Draft Municipality"),
                concedentName: uniqueName("Detail Draft Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("Detail Draft Concession"),
            });

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail).toBeNull();
        });

        it("returns null for a procedure whose notice is not yet published", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("Detail Unpublished Municipality"),
                concedentName: uniqueName("Detail Unpublished Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("Detail Unpublished Concession"),
            });
            await procedureTestingRepository.markOpenForSubmission(
                procedureId,
                uniqueName("121"),
            );

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail).toBeNull();
        });

        it("returns null for an amendment working copy", async () => {
            // Arrange
            const { procedureId } =
                await createPublishedProcedure("Detail Amendment");
            const amendmentResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(amendmentResult);

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    amendmentResult.value.amendmentId,
                );

            // Assert
            expect(detail).toBeNull();
        });

        it("returns null for an unknown procedure id", async () => {
            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    createUuid(),
                );

            // Assert
            expect(detail).toBeNull();
        });

        it("returns the concedent, threshold, status and notice date of a published procedure", async () => {
            // Arrange
            const organizationName = uniqueName("Detail Fields Municipality");
            const concedentName = uniqueName("Detail Fields Concedent");
            await createConcedentOfficer({
                organizationName,
                concedentName,
                concedentType: ConcedentType.Municipal,
            });
            const concessionName = uniqueName("Detail Fields Concession");
            const publicationNumber = uniqueName("121");
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName,
                publicationNumber,
                publishedAt: noticePublishedAt,
                isAboveEuropeanThreshold: true,
            });

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail).toMatchObject({
                id: procedureId,
                publicationNumber,
                concessionName,
                isAboveEuropeanThreshold: true,
                status: "OPEN",
                concedentName,
                concedentType: ConcedentType.Municipal,
                jointConcedentNames: [],
                isJointConcession: false,
                noticePublishedAt,
            });
        });

        it("returns the joint concedent names of a joint concession in order", async () => {
            // Arrange
            const firstJointConcedentName = uniqueName(
                "Detail Joint First Concedent",
            );
            const secondJointConcedentName = uniqueName(
                "Detail Joint Second Concedent",
            );
            const firstJointOfficer = await createConcedentOfficer({
                organizationName: uniqueName("Detail Joint First Org"),
                concedentName: firstJointConcedentName,
            });
            const secondJointOfficer = await createConcedentOfficer({
                organizationName: uniqueName("Detail Joint Second Org"),
                concedentName: secondJointConcedentName,
            });
            await createConcedentOfficer({
                organizationName: uniqueName("Detail Primary Municipality"),
                concedentName: uniqueName("Detail Primary Concedent"),
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("Detail Joint Concession"),
                publicationNumber: uniqueName("121"),
                publishedAt: noticePublishedAt,
                jointConcedentOrganizationIds: [
                    secondJointOfficer.organizationId,
                    firstJointOfficer.organizationId,
                ],
            });

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail).toMatchObject({
                isJointConcession: true,
                jointConcedentNames: [
                    secondJointConcedentName,
                    firstJointConcedentName,
                ],
            });
        });

        it("returns the concedent and partner names the procedure states after both profiles are renamed", async () => {
            // Arrange
            const statedPartnerName = uniqueName("Detail Stated Partner");
            const statedConcedentName = uniqueName("Detail Stated Concedent");
            const partner = await createConcedentOfficer({
                organizationName: uniqueName("Detail Stated Partner Org"),
                concedentName: statedPartnerName,
            });
            const primary = await createConcedentOfficer({
                organizationName: uniqueName("Detail Stated Municipality"),
                concedentName: statedConcedentName,
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("Detail Stated Concession"),
                publicationNumber: uniqueName("121"),
                publishedAt: noticePublishedAt,
                jointConcedentOrganizationIds: [partner.organizationId],
            });
            await renameConcedentProfile({
                organizationId: primary.organizationId,
                concedentName: uniqueName("Detail Renamed Concedent"),
            });
            await renameConcedentProfile({
                organizationId: partner.organizationId,
                concedentName: uniqueName("Detail Renamed Partner"),
            });

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail).toMatchObject({
                concedentName: statedConcedentName,
                jointConcedentNames: [statedPartnerName],
            });
        });

        it("returns the related concession only once it has been opened", async () => {
            // Arrange
            const draft = await createPublishedProcedure("Detail DraftConc");
            await createConcessionForProcedure({
                procedureId: draft.procedureId,
                concedentOrganizationId: draft.concedentOrganizationId,
            });
            const opened = await createPublishedProcedure("Detail OpenConc");
            const { publicationNumber } =
                await createOpenedConcessionForProcedure({
                    procedureId: opened.procedureId,
                    concedentOrganizationId: opened.concedentOrganizationId,
                });

            // Act
            const [draftDetail, openedDetail] = await Promise.all([
                publicProcedureDetailReadOnlyRepository.findDetailById(
                    draft.procedureId,
                ),
                publicProcedureDetailReadOnlyRepository.findDetailById(
                    opened.procedureId,
                ),
            ]);

            // Assert
            expect(draftDetail?.concession).toBeNull();
            expect(openedDetail?.concession).toMatchObject({
                publicationNumber,
            });
        });

        // The concession self-relation is the one thing that could double this
        // join, and nothing but a test in this module catches a regression here:
        // an amendment carries no procedureId, so the join provably cannot find
        // it (docs/adr/0012-concession-amendments.md).
        it("still resolves exactly one concession while that concession has an amendment", async () => {
            // Arrange
            const opened = await createPublishedProcedure("Detail AmendedConc");
            const { concessionId, publicationNumber } =
                await createOpenedConcessionForProcedure({
                    procedureId: opened.procedureId,
                    concedentOrganizationId: opened.concedentOrganizationId,
                });
            const amendmentResult = await createConcessionAmendmentAction({
                concessionId,
            });
            expectSuccessResult(amendmentResult);

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    opened.procedureId,
                );

            // Assert
            expect(detail?.concession).toMatchObject({
                id: concessionId,
                publicationNumber,
            });
        });

        it("returns the estimated value as a number rather than a decimal", async () => {
            // Arrange
            const estimatedValueEur = 1_250_000;
            const maxDurationMonths = 120;
            const { procedureId } =
                await createPublishedProcedure("Detail Value");
            await publicProcedureTestingRepository.setPublishedBasicData(
                procedureId,
                { estimatedValueEur, maxDurationMonths },
            );

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail?.estimatedValueEur).toBe(estimatedValueEur);
            expect(detail?.estimatedValueBgn).toBeNull();
            expect(detail?.maxDurationMonths).toBe(maxDurationMonths);
        });

        it("returns the BGN original of the estimated value of a migrated completed procedure", async () => {
            // Arrange
            const estimatedValueEur = 511_291.88;
            const estimatedValueBgn = 1_000_000;
            const { procedureId } =
                await createPublishedProcedure("Detail Bgn Value");
            await publicProcedureTestingRepository.setPublishedBasicData(
                procedureId,
                { estimatedValueEur },
            );
            await procedureTestingRepository.stampEstimatedValueBgn(
                procedureId,
                {
                    isMigrated: true,
                    status: completedStatus,
                    estimatedValueBgn,
                },
            );

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail?.estimatedValueEur).toBe(estimatedValueEur);
            expect(detail?.estimatedValueBgn).toBe(estimatedValueBgn);
        });

        it("returns the fields a migrated procedure never recorded as null and its legacy subject as stored", async () => {
            // Arrange
            const legacySubjectType =
                "LEGACY_SPECIAL_USE_STATE_PROPERTY_ZK_1995";
            const { procedureId } =
                await createPublishedProcedure("Detail Migrated");
            await prisma.procedure.update({
                where: { id: procedureId },
                data: {
                    isMigrated: true,
                    concessionSubjectType: legacySubjectType,
                    procedureType: null,
                    estimatedValueEur: null,
                    maxDurationMonths: null,
                },
            });

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail?.concessionSubjectType).toBe(legacySubjectType);
            expect(detail?.procedureType).toBeNull();
            expect(detail?.estimatedValueEur).toBeNull();
            expect(detail?.maxDurationMonths).toBeNull();
        });

        it("excludes an unsigned opening decision and includes a signed one with its number and date", async () => {
            // Arrange
            const decisionNumber = uniqueName("OK-10");
            const unsigned = await createPublishedProcedure("Detail Unsigned");
            await publicProcedureTestingRepository.setOpeningDecisionOutcome(
                unsigned.procedureId,
                { status: draftStatus, signedDocumentId: createUuid() },
            );
            const signed = await createPublishedProcedure("Detail Signed");
            await publicProcedureTestingRepository.setOpeningDecisionOutcome(
                signed.procedureId,
                {
                    status: signedStatus,
                    signedDocumentId: createUuid(),
                    decisionNumber,
                    decisionDate,
                },
            );

            // Act
            const [unsignedDetail, signedDetail] = await Promise.all([
                publicProcedureDetailReadOnlyRepository.findDetailById(
                    unsigned.procedureId,
                ),
                publicProcedureDetailReadOnlyRepository.findDetailById(
                    signed.procedureId,
                ),
            ]);

            // Assert
            expect(unsignedDetail?.signedDecisions).toEqual([]);
            expect(signedDetail?.signedDecisions).toEqual([
                {
                    id: expect.any(String),
                    kind: PublicSignedDecisionKind.Opening,
                    decisionNumber,
                    decisionDate,
                    terminationDecisionType: null,
                },
            ]);
        });

        it("excludes a signed decision that carries no signed document", async () => {
            // Arrange
            const { procedureId } =
                await createPublishedProcedure("Detail NoFile");
            await publicProcedureTestingRepository.setOpeningDecisionOutcome(
                procedureId,
                { status: signedStatus, signedDocumentId: null, decisionDate },
            );

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail?.signedDecisions).toEqual([]);
        });

        it("returns the signed decisions in lifecycle order with amendments by decision date", async () => {
            // Arrange
            const { procedureId } =
                await createPublishedProcedure("Detail Order");
            await publicProcedureTestingRepository.setOpeningDecisionOutcome(
                procedureId,
                {
                    status: signedStatus,
                    signedDocumentId: createUuid(),
                    decisionDate,
                },
            );
            // The amendment and selection decisions reference their signed file
            // through a real foreign key, so those need documents that exist.
            const [
                laterAmendmentFile,
                earlierAmendmentFile,
                selectionFile,
                secondRankSelectionFile,
            ] = await Promise.all([
                createPublicImageDocument({ scopeId: procedureId }),
                createPublicImageDocument({ scopeId: procedureId }),
                createPublicImageDocument({ scopeId: procedureId }),
                createPublicImageDocument({ scopeId: procedureId }),
            ]);
            // Created newest first, so the ordering cannot come from insertion.
            await publicProcedureTestingRepository.createAmendmentDecision(
                procedureId,
                {
                    status: signedStatus,
                    signedDocumentId: laterAmendmentFile.documentId,
                    decisionDate: laterDecisionDate,
                },
            );
            await publicProcedureTestingRepository.createAmendmentDecision(
                procedureId,
                {
                    status: signedStatus,
                    signedDocumentId: earlierAmendmentFile.documentId,
                    decisionDate,
                },
            );
            // Created second-place first, so the ordering cannot come from
            // insertion either.
            await publicProcedureTestingRepository.createConcessionaireSelectionDecision(
                procedureId,
                {
                    status: signedStatus,
                    kind: secondRankedSelectionKind,
                    signedDocumentId: secondRankSelectionFile.documentId,
                    decisionDate: laterDecisionDate,
                },
            );
            await publicProcedureTestingRepository.createConcessionaireSelectionDecision(
                procedureId,
                {
                    status: signedStatus,
                    signedDocumentId: selectionFile.documentId,
                    decisionDate,
                },
            );
            await publicProcedureTestingRepository.createSignedTerminationDecision(
                procedureId,
                decisionDate,
                createUuid(),
            );

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(
                detail?.signedDecisions.map((decision) => decision.kind),
            ).toEqual([
                PublicSignedDecisionKind.Opening,
                PublicSignedDecisionKind.Amendment,
                PublicSignedDecisionKind.Amendment,
                PublicSignedDecisionKind.ConcessionaireSelection,
                PublicSignedDecisionKind.SecondRankConcessionaireSelection,
                PublicSignedDecisionKind.Termination,
            ]);
            expect(
                detail?.signedDecisions
                    .filter(
                        (decision) =>
                            decision.kind ===
                            PublicSignedDecisionKind.Amendment,
                    )
                    .map((decision) => decision.decisionDate),
            ).toEqual([decisionDate, laterDecisionDate]);
        });

        it("returns the published concession notice and its below-threshold corrigendum as separate publications", async () => {
            // Arrange
            const corrigendumPublishedAt = new Date("2024-05-10T10:00:00.000Z");
            const { procedureId } =
                await createPublishedProcedure("Detail Notices");
            await publicProcedureTestingRepository.createPublishedCorrigendum(
                procedureId,
                corrigendumPublishedAt,
            );

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail?.publications).toMatchObject([
                {
                    kind: PublicProcedurePublicationKind.ConcessionNotice,
                    publishedAt: noticePublishedAt,
                    hasConsolidatedDocument: false,
                },
                {
                    kind: PublicProcedurePublicationKind.Corrigendum,
                    publishedAt: corrigendumPublishedAt,
                },
            ]);
        });

        it("returns a below-threshold corrigendum as one publication carrying its correction notice and its consolidated version", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure(
                "Detail Corrigendum Documents",
            );
            const { procedurePublicationId } =
                await publicProcedureTestingRepository.createPublishedCorrigendum(
                    procedureId,
                    new Date("2024-05-10T10:00:00.000Z"),
                );
            const [correctionNotice, consolidatedVersion] = await Promise.all([
                createPublicImageDocument({ scopeId: procedureId }),
                createPublicImageDocument({ scopeId: procedureId }),
            ]);
            await Promise.all([
                publicProcedureTestingRepository.attachCorrigendumNoticeDocument(
                    procedurePublicationId,
                    correctionNotice.documentId,
                ),
                publicProcedureTestingRepository.attachPublicationNoticeDocument(
                    procedurePublicationId,
                    consolidatedVersion.documentId,
                ),
            ]);

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(
                detail?.publications.filter(
                    (publication) =>
                        publication.kind ===
                        PublicProcedurePublicationKind.Corrigendum,
                ),
            ).toEqual([
                expect.objectContaining({
                    id: procedurePublicationId,
                    hasDocument: true,
                    hasConsolidatedDocument: true,
                }),
            ]);
        });

        it("reports a below-threshold corrigendum without a correction notice as carrying no document even when its consolidated version is stored", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure(
                "Detail Corrigendum Pending",
            );
            const { procedurePublicationId } =
                await publicProcedureTestingRepository.createPublishedCorrigendum(
                    procedureId,
                    new Date("2024-05-10T10:00:00.000Z"),
                );
            const { documentId } = await createPublicImageDocument({
                scopeId: procedureId,
            });
            await publicProcedureTestingRepository.attachPublicationNoticeDocument(
                procedurePublicationId,
                documentId,
            );

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(
                detail?.publications.find(
                    (publication) => publication.id === procedurePublicationId,
                ),
            ).toMatchObject({
                hasDocument: false,
                hasConsolidatedDocument: true,
            });
        });

        it("reports a notice as carrying no document until one has been stored", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure(
                "Detail NoticeDoc Pending",
            );

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail?.publications).toMatchObject([
                { hasDocument: false },
            ]);
        });

        it("reports a notice as carrying a document once one has been stored", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure(
                "Detail NoticeDoc Stored",
            );
            const { procedurePublicationId } =
                await publicProcedureTestingRepository.findConcessionNoticeId(
                    procedureId,
                );
            const { documentId } = await createPublicImageDocument({
                scopeId: procedureId,
            });
            await publicProcedureTestingRepository.attachPublicationNoticeDocument(
                procedurePublicationId,
                documentId,
            );

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail?.publications).toMatchObject([{ hasDocument: true }]);
        });

        it("returns no State Gazette issue while the gazette publication is unconfirmed", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure(
                "Detail Gazette Pending",
            );

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail?.publications).toMatchObject([
                {
                    kind: PublicProcedurePublicationKind.ConcessionNotice,
                    stateGazetteIssueNumber: null,
                    stateGazetteIssueDate: null,
                },
            ]);
        });

        it("returns the State Gazette issue number and date confirmed on the notice", async () => {
            // Arrange
            const stateGazetteIssueNumber = uniqueName("42");
            const { procedureId } = await createPublishedProcedure(
                "Detail Gazette Confirmed",
            );
            await confirmStateGazetteIssueOnNotice({
                procedureId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail?.publications).toMatchObject([
                {
                    kind: PublicProcedurePublicationKind.ConcessionNotice,
                    stateGazetteIssueNumber,
                    stateGazetteIssueDate,
                },
            ]);
        });

        // A corrigendum is announced by the notice it corrects, so its own
        // gazette columns stay empty (a database CHECK enforces it) and the
        // issue must be read off the notice rather than the newest publication.
        it("returns the State Gazette issue on the notice and none on its corrigendum", async () => {
            // Arrange
            const corrigendumPublishedAt = new Date("2024-05-10T10:00:00.000Z");
            const stateGazetteIssueNumber = uniqueName("43");
            const { procedureId } = await createPublishedProcedure(
                "Detail Gazette Corrigendum",
            );
            await confirmStateGazetteIssueOnNotice({
                procedureId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });
            await publicProcedureTestingRepository.createPublishedCorrigendum(
                procedureId,
                corrigendumPublishedAt,
            );

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail?.publications).toMatchObject([
                {
                    kind: PublicProcedurePublicationKind.ConcessionNotice,
                    stateGazetteIssueNumber,
                    stateGazetteIssueDate,
                },
                {
                    kind: PublicProcedurePublicationKind.Corrigendum,
                    stateGazetteIssueNumber: null,
                    stateGazetteIssueDate: null,
                },
            ]);
        });

        it("returns an open registry file with no closing date", async () => {
            // Arrange
            const { procedureId, publicationNumber } =
                await createPublishedProcedure("Detail Open File");

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail).toMatchObject({
                publicationNumber,
                batchStatus: "OPEN",
                batchClosedOn: null,
            });
        });

        it("hides the closing document while the registry file is open, even once one is attached", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure(
                "Detail Open File Doc",
            );
            await publicProcedureTestingRepository.createSignedTerminationDecision(
                procedureId,
                decisionDate,
            );
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            if (!procedure?.batchId) {
                throw new Error("Expected the procedure to be in a batch.");
            }
            await attachBatchClosingDocument({ batchId: procedure.batchId });

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail).toMatchObject({
                batchStatus: "OPEN",
                batchClosingDocument: null,
            });
        });

        it("returns the registry file's status, closing date and closing document once it is closed", async () => {
            // Arrange
            const closedOn = new Date("2024-07-01T10:00:00.000Z");
            const { procedureId, publicationNumber } =
                await createPublishedProcedure("Detail Closed File");
            await publicProcedureTestingRepository.createSignedTerminationDecision(
                procedureId,
                decisionDate,
            );
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            if (!procedure?.batchId) {
                throw new Error("Expected the procedure to be in a batch.");
            }
            const { documentId } = await attachBatchClosingDocument({
                batchId: procedure.batchId,
            });
            await procedureTestingRepository.markBatchClosed(
                procedure.batchId,
                documentId,
                closedOn,
            );

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail).toMatchObject({
                publicationNumber,
                batchStatus: "CLOSED",
                batchClosedOn: closedOn,
                batchClosingDocument: { batchId: procedure.batchId },
            });
        });

        it("returns a signed decision of a procedure that has since been terminated", async () => {
            // Arrange
            const { procedureId } =
                await createPublishedProcedure("Detail Terminated");
            await publicProcedureTestingRepository.setOpeningDecisionOutcome(
                procedureId,
                {
                    status: signedStatus,
                    signedDocumentId: createUuid(),
                    decisionDate,
                },
            );
            await publicProcedureTestingRepository.createSignedTerminationDecision(
                procedureId,
                decisionDate,
                createUuid(),
            );

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail?.status).toBe("TERMINATED");
            expect(
                detail?.signedDecisions.map((decision) => decision.kind),
            ).toEqual([
                PublicSignedDecisionKind.Opening,
                PublicSignedDecisionKind.Termination,
            ]);
        });

        it("returns a migrated completed procedure without a published notice in a file migrated closed", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("Detail NoNotice Municipality"),
                concedentName: uniqueName("Detail NoNotice Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("Detail NoNotice Concession"),
            });
            const { batchId } =
                await procedureTestingRepository.markOpenForSubmission(
                    procedureId,
                    uniqueName("111-53"),
                );
            await prisma.procedure.update({
                where: { id: procedureId },
                data: { isMigrated: true, status: completedStatus },
            });
            await prisma.procedureBatch.update({
                where: { id: batchId },
                data: { isMigrated: true, status: "CLOSED" },
            });

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail).toMatchObject({
                id: procedureId,
                status: completedStatus,
                noticePublishedAt: null,
                publications: [],
                batchStatus: "CLOSED",
                batchClosedOn: null,
                batchClosingDocument: null,
            });
        });
    });
});

describe("publicProcedureDetailReadOnlyRepository.findPublicDocumentsById", () => {
    describe("success", () => {
        it("returns an empty list for a procedure with no documents", async () => {
            // Arrange
            const { procedureId } =
                await createPublishedProcedure("Detail NoDocs");

            // Act
            const documents =
                await publicProcedureDetailReadOnlyRepository.findPublicDocumentsById(
                    procedureId,
                );

            // Assert
            expect(documents).toEqual([]);
        });

        it("returns the public document with its file name and current version", async () => {
            // Arrange
            const description = uniqueName("Documentation");
            const { procedureId } =
                await createPublishedProcedure("Detail OneDoc");
            const { procedureDocumentId, currentEntryId } =
                await createProcedureDocument({
                    procedureId,
                    type: ProcedureDocumentType.ConcessionDocumentation,
                    description,
                });

            // Act
            const documents =
                await publicProcedureDetailReadOnlyRepository.findPublicDocumentsById(
                    procedureId,
                );

            // Assert
            expect(documents).toEqual([
                {
                    id: procedureDocumentId,
                    type: PublicProcedureDocumentType.ConcessionDocumentation,
                    description,
                    versions: [
                        {
                            entryId: currentEntryId,
                            documentName: "image.png",
                            isCurrent: true,
                            publishedAt: expect.any(Date),
                        },
                    ],
                },
            ]);
        });

        it("returns every public version newest first, marking only the current one", async () => {
            // Arrange
            const { procedureId } =
                await createCompletedPublishedProcedure("Detail Versions");
            const { currentEntryId, previousEntryId } =
                await createProcedureDocument({
                    procedureId,
                    type: ProcedureDocumentType.Other,
                    description: uniqueName("Documentation"),
                    withSecondVersion: true,
                });

            // Act
            const documents =
                await publicProcedureDetailReadOnlyRepository.findPublicDocumentsById(
                    procedureId,
                );

            // Assert
            expect(
                documents[0]?.versions.map((version) => ({
                    entryId: version.entryId,
                    isCurrent: version.isCurrent,
                })),
            ).toEqual([
                { entryId: currentEntryId, isCurrent: true },
                { entryId: previousEntryId, isCurrent: false },
            ]);
        });

        it("excludes a private document", async () => {
            // Arrange
            const { procedureId } =
                await createCompletedPublishedProcedure("Detail PrivateDoc");
            await createProcedureDocument({
                procedureId,
                type: ProcedureDocumentType.Other,
                description: uniqueName("Documentation"),
                isDocumentPublic: false,
            });

            // Act
            const documents =
                await publicProcedureDetailReadOnlyRepository.findPublicDocumentsById(
                    procedureId,
                );

            // Assert
            expect(documents).toEqual([]);
        });

        it("excludes a private version of a public document", async () => {
            // Arrange
            const { procedureId } = await createCompletedPublishedProcedure(
                "Detail PrivateVersion",
            );
            const { currentEntryId } = await createProcedureDocument({
                procedureId,
                type: ProcedureDocumentType.Other,
                description: uniqueName("Documentation"),
                withSecondVersion: true,
                isPreviousVersionPublic: false,
            });

            // Act
            const documents =
                await publicProcedureDetailReadOnlyRepository.findPublicDocumentsById(
                    procedureId,
                );

            // Assert
            expect(
                documents[0]?.versions.map((version) => version.entryId),
            ).toEqual([currentEntryId]);
        });

        it("excludes a deleted document", async () => {
            // Arrange
            const { procedureId } =
                await createCompletedPublishedProcedure("Detail DeletedDoc");
            await createProcedureDocument({
                procedureId,
                type: ProcedureDocumentType.Other,
                description: uniqueName("Documentation"),
                isDeleted: true,
            });

            // Act
            const documents =
                await publicProcedureDetailReadOnlyRepository.findPublicDocumentsById(
                    procedureId,
                );

            // Assert
            expect(documents).toEqual([]);
        });
    });
});

describe("publicProcedureDetailReadOnlyRepository.findPublicComplaintsById", () => {
    describe("success", () => {
        it("returns an empty list while no complaint of the procedure is published", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure(
                "Detail Complaint Hidden",
            );
            await createComplaintForProcedure({ procedureId, stage: "draft" });
            await createComplaintForProcedure({ procedureId, stage: "filled" });

            // Act
            const complaints =
                await publicProcedureDetailReadOnlyRepository.findPublicComplaintsById(
                    procedureId,
                );

            // Assert
            expect(complaints).toEqual([]);
        });

        it("returns the published complaints with their file names, oldest first, and hides the rest", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure(
                "Detail Complaint Public",
            );
            const first = await createComplaintForProcedure({
                procedureId,
                stage: "published",
            });
            await createComplaintForProcedure({ procedureId, stage: "filled" });
            const second = await createComplaintForProcedure({
                procedureId,
                stage: "published",
            });

            // Act
            const complaints =
                await publicProcedureDetailReadOnlyRepository.findPublicComplaintsById(
                    procedureId,
                );

            // Assert
            expect(complaints).toEqual([
                {
                    id: first.procedureComplaintId,
                    documentName: first.complaintDocumentName,
                    decisions: [],
                },
                {
                    id: second.procedureComplaintId,
                    documentName: second.complaintDocumentName,
                    decisions: [],
                },
            ]);
        });

        it("lists the decisions and rulings under their published complaint, oldest first", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure(
                "Detail Complaint Decisions",
            );
            const complaint = await createComplaintForProcedure({
                procedureId,
                stage: "published",
            });
            const decision = await addDecisionToComplaint({
                procedureComplaintId: complaint.procedureComplaintId,
                type: PublicComplaintDecisionType.Decision,
            });
            const ruling = await addDecisionToComplaint({
                procedureComplaintId: complaint.procedureComplaintId,
                type: PublicComplaintDecisionType.Ruling,
            });

            // Act
            const complaints =
                await publicProcedureDetailReadOnlyRepository.findPublicComplaintsById(
                    procedureId,
                );

            // Assert
            expect(complaints).toEqual([
                {
                    id: complaint.procedureComplaintId,
                    documentName: complaint.complaintDocumentName,
                    decisions: [decision, ruling].map((decision) => ({
                        id: decision.decisionId,
                        type: decision.type,
                        decisionNumber: decision.decisionNumber,
                        decisionDate: expect.any(Date),
                        reviewBody: PublicComplaintReviewBody.Cpc,
                        documentName: decision.documentName,
                    })),
                },
            ]);
        });

        it("hides the decisions of a complaint that is not published", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure(
                "Detail Complaint DecisionHidden",
            );
            const complaint = await createComplaintForProcedure({
                procedureId,
                stage: "published",
            });
            await addDecisionToComplaint({
                procedureComplaintId: complaint.procedureComplaintId,
            });
            await procedureComplaintTestingRepository.setStatus(
                complaint.procedureComplaintId,
                "FILLED",
            );

            // Act
            const complaints =
                await publicProcedureDetailReadOnlyRepository.findPublicComplaintsById(
                    procedureId,
                );

            // Assert
            expect(complaints).toEqual([]);
        });
    });
});
