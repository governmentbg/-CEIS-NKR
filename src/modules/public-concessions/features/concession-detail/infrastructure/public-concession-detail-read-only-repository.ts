import "server-only";

import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { isSpecialConcessionLaw } from "@/building-blocks/domain/concession-law";
import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import { internalOnlyPublicationFormKeys } from "@/building-blocks/publication-forms-shared";
import type { Prisma } from "@/generated/prisma/client";
import {
    type PublicConcessionLaw,
    type PublicConcessionPlace,
    type PublicConcessionStatus,
    type PublicConcessionSubjectType,
    publicConcessionStatuses,
} from "../../concession-register";
import type {
    PublicConcessionDocumentType,
    PublicConcessionPublicationKind,
    PublicConcessionSubcontractingContractStatus,
} from "../domain/public-concession-detail-query";
import type {
    PublicConcessionDetail,
    PublicConcessionDocument,
    PublicConcessionExecutionInfo,
    PublicConcessionPublication,
    PublicConcessionSubcontractingContract,
    PublicConcessionTerminationInfo,
} from "./models/public-concession-detail-read-models";

// This module reads tables that other modules own (see the read-model module
// rules in docs/modular-monolith.md). One public registry file is the
// concession, both of its concedents, the procedure it came from, the notices
// published for it, its public documents, the yearly execution information
// it published and its subcontracting contracts — several modules' worth of
// tables that only mean anything presented together, so they are selected
// here rather than stitched from several module contracts.

const awardNoticeKind = "AWARD_NOTICE";
const publishedPublicationStatus = "published";
const activeConcessionDocumentStatus = "ACTIVE";
const publishedTerminationInfoStatus = "PUBLISHED";
const publishedPublicationWhere = {
    status: publishedPublicationStatus,
    publishedAt: { not: null },
} as const;

// The visibility rule the register applies: the concession has reached a
// post-publication status, has minted its Lot ID, is an original rather than an
// amendment working copy, and has published its award notice, unless the
// previous registry published it only in TED and it was migrated without one
// (ADR migration-0007).
const publicConcessionWhere = {
    amendmentOfConcessionId: null,
    publicationNumber: { not: null },
    status: { in: [...publicConcessionStatuses] },
    OR: [
        {
            publications: {
                some: { kind: awardNoticeKind, ...publishedPublicationWhere },
            },
        },
        { isMigrated: true },
    ],
} satisfies Prisma.ConcessionWhereInput;

type PublicBasicData = Pick<
    PublicConcessionDetail,
    | "subjectShortDescription"
    | "objectShortDescription"
    | "concessionTerritory"
    | "placesOfPerformance"
    | "concessionaireName"
    | "contractValueEur"
    | "contractValueBgn"
    | "contractSignedOn"
    | "contractStartsOn"
    | "contractDurationMonths"
>;

const specialLawPublicBasicData: PublicBasicData = {
    subjectShortDescription: null,
    objectShortDescription: null,
    concessionTerritory: null,
    placesOfPerformance: [],
    concessionaireName: null,
    contractValueEur: null,
    contractValueBgn: null,
    contractSignedOn: null,
    contractStartsOn: null,
    contractDurationMonths: null,
};

// A special-law concession is described by its publication form alone, and its
// hidden basic-data columns may still hold stale values, so the law — never
// whether a column is null — decides that none of them is public
// (docs/adr/0037-special-law-concession-basic-data-reduction.md).
function publicBasicData(
    law: string,
    basicData: PublicBasicData,
): PublicBasicData {
    return isSpecialConcessionLaw(law) ? specialLawPublicBasicData : basicData;
}

export const publicConcessionDetailReadOnlyRepository = {
    /**
     * Applies the public visibility rule. A concession under Приложение № 4
     * above the threshold publishes two award notices on the same date, so the
     * first one stands for its opening either way.
     */
    async findDetailById(
        concessionId: string,
    ): Promise<PublicConcessionDetail | null> {
        const concession = await getDatabaseClient().concession.findFirst({
            where: { id: concessionId, ...publicConcessionWhere },
            select: {
                id: true,
                publicationNumber: true,
                concessionName: true,
                status: true,
                law: true,
                origin: true,
                isAboveEuropeanThreshold: true,
                concessionSubjectType: true,
                subjectShortDescription: true,
                objectShortDescription: true,
                concessionTerritory: true,
                placesOfPerformance: true,
                concessionaireName: true,
                contractValueEur: true,
                contractValueBgn: true,
                contractSignedOn: true,
                contractStartsOn: true,
                contractDurationMonths: true,
                terminatedOn: true,
                procedureId: true,
                procedurePublicationNumber: true,
                concedentName: true,
                organization: {
                    select: {
                        concedent: {
                            select: { concedentType: true },
                        },
                    },
                },
                jointConcedents: {
                    select: { concedentName: true },
                    orderBy: { position: "asc" },
                },
                // Every published notice is read, because the opening date is
                // the award notice's even where that notice is an internal-only
                // Формуляр; which of them the public may see is decided below.
                publications: {
                    where: publishedPublicationWhere,
                    orderBy: [{ publishedAt: "asc" }, { id: "asc" }],
                    select: {
                        id: true,
                        kind: true,
                        formKey: true,
                        publishedAt: true,
                        publicationFormId: true,
                        stateGazetteIssueNumber: true,
                        stateGazetteIssueDate: true,
                    },
                },
            },
        });

        if (!concession) {
            return null;
        }

        const concedentType = concession.organization.concedent?.concedentType;

        // An internal-only form is never listed publicly, although the
        // finalized ЗПБ/ЗВ Формуляр is the very row the lot is public by: the
        // lot is public exactly because it exists, but the record itself is
        // not (docs/adr/0014-zpb-zv-concession-lot-forms.md).
        const publicPublications = concession.publications.filter(
            (publication) =>
                !internalOnlyPublicationFormKeys.has(publication.formKey),
        );

        const publicationFormIdsWithDocument =
            await findPublicationFormIdsWithDocument(
                publicPublications.map(
                    (publication) => publication.publicationFormId,
                ),
            );

        const publications: PublicConcessionPublication[] =
            publicPublications.map((publication) => ({
                id: publication.id,
                kind: publication.kind as PublicConcessionPublicationKind,
                // Non-null by the `publishedAt: { not: null }` filter, which
                // Prisma's generated type cannot narrow.
                publishedAt: publication.publishedAt as Date,
                hasDocument: publicationFormIdsWithDocument.has(
                    publication.publicationFormId,
                ),
                stateGazetteIssueNumber: publication.stateGazetteIssueNumber,
                stateGazetteIssueDate: publication.stateGazetteIssueDate,
            }));

        return {
            id: concession.id,
            // Non-null by the base visibility rule, which Prisma's generated
            // type cannot narrow.
            publicationNumber: concession.publicationNumber as string,
            concessionName: concession.concessionName,
            status: concession.status as PublicConcessionStatus,
            law: concession.law as PublicConcessionLaw,
            // Matches the Prisma enum literal: a read-model module reads the
            // column directly rather than through the concessions module.
            isAnnex4Exception: concession.origin === "ANNEX_4_EXCEPTION",
            isAboveEuropeanThreshold: concession.isAboveEuropeanThreshold,
            concessionSubjectType:
                concession.concessionSubjectType as PublicConcessionSubjectType,
            isJointConcession: concession.jointConcedents.length > 0,
            concedentName: concession.concedentName,
            concedentType: (concedentType as ConcedentType) ?? null,
            jointConcedentNames: concession.jointConcedents.map(
                ({ concedentName }) => concedentName,
            ),
            ...publicBasicData(concession.law, {
                subjectShortDescription: concession.subjectShortDescription,
                objectShortDescription: concession.objectShortDescription,
                concessionTerritory: concession.concessionTerritory,
                placesOfPerformance:
                    (concession.placesOfPerformance as
                        | PublicConcessionPlace[]
                        | null) ?? [],
                concessionaireName: concession.concessionaireName,
                // A Prisma Decimal cannot cross into a client component, so
                // the value is converted here rather than at the boundary.
                contractValueEur:
                    concession.contractValueEur?.toNumber() ?? null,
                contractValueBgn:
                    concession.contractValueBgn?.toNumber() ?? null,
                contractSignedOn: concession.contractSignedOn,
                contractStartsOn: concession.contractStartsOn,
                contractDurationMonths: concession.contractDurationMonths,
            }),
            terminatedOn: concession.terminatedOn,
            openedAt:
                concession.publications.find(
                    (publication) => publication.kind === awardNoticeKind,
                )?.publishedAt ?? null,
            // The snapshotted Lot ID is what the procedure is cited by, so a
            // concession without one cannot link to it even when the relation
            // is set.
            procedure:
                concession.procedureId !== null &&
                concession.procedurePublicationNumber !== null
                    ? {
                          id: concession.procedureId,
                          publicationNumber:
                              concession.procedurePublicationNumber,
                      }
                    : null,
            publications,
        };
    },

    /**
     * The public documents of one concession, every public version included so
     * the page can offer the document's history. The page runs this alongside
     * `findDetailById` rather than after it, so visibility cannot be inherited
     * from that call and is repeated here: the same rule, applied to the
     * document's own concession.
     */
    async findPublicDocumentsById(
        concessionId: string,
    ): Promise<readonly PublicConcessionDocument[]> {
        const rows = await getDatabaseClient().concessionDocument.findMany({
            where: {
                concessionId,
                status: activeConcessionDocumentStatus,
                isPublic: true,
                concession: publicConcessionWhere,
            },
            orderBy: { createdAt: "asc" },
            select: {
                id: true,
                type: true,
                description: true,
                entries: {
                    where: { isPublic: true },
                    orderBy: { createdAt: "desc" },
                    select: {
                        id: true,
                        documentId: true,
                        activeUntil: true,
                        createdAt: true,
                    },
                },
            },
        });

        const documentNamesById = await findDocumentNamesById(
            rows.flatMap((row) => row.entries.map((entry) => entry.documentId)),
        );

        // A document whose every version is private has nothing to offer, so it
        // is dropped rather than rendered as an empty row.
        return rows.flatMap((row) =>
            row.entries.length === 0
                ? []
                : [
                      {
                          id: row.id,
                          type: row.type as PublicConcessionDocumentType,
                          description: row.description,
                          versions: row.entries.map((entry) => ({
                              entryId: entry.id,
                              documentName:
                                  documentNamesById.get(entry.documentId) ?? "",
                              isCurrent: entry.activeUntil === null,
                              publishedAt: entry.createdAt,
                          })),
                      },
                  ],
        );
    },

    /**
     * The published yearly execution information of one concession, newest
     * year first and, within a year, the most recently published first. The
     * page runs this alongside `findDetailById`, so the visibility rule is
     * repeated here rather than inherited: the same rule, applied to the
     * report's own concession. Only published rows qualify; a draft is the
     * concedent's alone.
     */
    async findPublishedExecutionInfosById(
        concessionId: string,
    ): Promise<readonly PublicConcessionExecutionInfo[]> {
        const rows = await getDatabaseClient().concessionExecutionInfo.findMany(
            {
                where: {
                    concessionId,
                    status: publishedPublicationStatus,
                    publishedAt: { not: null },
                    concession: publicConcessionWhere,
                },
                orderBy: [
                    { reportingYear: "desc" },
                    { publishedAt: "desc" },
                    { id: "asc" },
                ],
                select: {
                    id: true,
                    reportingYear: true,
                    publishedAt: true,
                    publicationFormId: true,
                },
            },
        );

        const publicationFormIdsWithDocument =
            await findPublicationFormIdsWithDocument(
                rows.map((row) => row.publicationFormId),
            );

        return rows.map((row) => ({
            id: row.id,
            reportingYear: row.reportingYear,
            // Non-null by the `publishedAt: { not: null }` filter, which
            // Prisma's generated type cannot narrow.
            publishedAt: row.publishedAt as Date,
            hasDocument: publicationFormIdsWithDocument.has(
                row.publicationFormId,
            ),
        }));
    },

    /**
     * The published termination information of one concession, which has at
     * most one. The visibility rule is repeated rather than inherited, as for
     * the execution information, and only a published row qualifies.
     */
    async findPublishedTerminationInfoById(
        concessionId: string,
    ): Promise<PublicConcessionTerminationInfo | null> {
        const row =
            await getDatabaseClient().concessionTerminationInfo.findFirst({
                where: {
                    concessionId,
                    status: publishedTerminationInfoStatus,
                    publishedAt: { not: null },
                    concession: publicConcessionWhere,
                },
                select: { id: true, publishedAt: true },
            });

        if (!row) {
            return null;
        }

        // Non-null by the `publishedAt: { not: null }` filter, which Prisma's
        // generated type cannot narrow.
        return { id: row.id, publishedAt: row.publishedAt as Date };
    },

    /**
     * The visibility rule is repeated rather than inherited, as for the
     * execution information.
     */
    async findSubcontractingContractsById(
        concessionId: string,
    ): Promise<readonly PublicConcessionSubcontractingContract[]> {
        const rows =
            await getDatabaseClient().concessionSubcontractingContract.findMany(
                {
                    where: { concessionId, concession: publicConcessionWhere },
                    orderBy: [
                        { signedDate: "asc" },
                        { createdAt: "asc" },
                        { id: "asc" },
                    ],
                    // The subcontractor's registration number is never selected:
                    // it is free text that can hold a natural person's ЕГН, and
                    // no legal basis for publishing it is recorded
                    // (docs/adr/0025-concession-subcontractors.md).
                    select: {
                        id: true,
                        status: true,
                        contractNumber: true,
                        signedDate: true,
                        providedToConcedentDate: true,
                        effectiveDate: true,
                        termInMonths: true,
                        subcontractorName: true,
                        subcontractorCountryCode: true,
                        subcontractorRegister: true,
                        subcontractorNamedInApplication: true,
                        activities: {
                            orderBy: [
                                { activity: { createdAt: "asc" } },
                                { activity: { id: "asc" } },
                            ],
                            select: { activity: { select: { value: true } } },
                        },
                    },
                },
            );

        return rows.map((row) => ({
            id: row.id,
            status: row.status as PublicConcessionSubcontractingContractStatus,
            contractNumber: row.contractNumber,
            signedDate: row.signedDate,
            providedToConcedentDate: row.providedToConcedentDate,
            effectiveDate: row.effectiveDate,
            termInMonths: row.termInMonths,
            subcontractorName: row.subcontractorName,
            subcontractorCountryCode: row.subcontractorCountryCode,
            subcontractorRegister: row.subcontractorRegister,
            subcontractorNamedInApplication:
                row.subcontractorNamedInApplication,
            activities: row.activities.map(({ activity }) => activity.value),
        }));
    },
};

// `ConcessionPublication.publicationFormId` is a bare uuid column rather than a
// declared Prisma relation — the publication form is a building block, and
// modelling the relation would couple it to the concessions module — so there is
// no field to nest a select through. Which notices have a stored document is
// resolved with a lookup keyed by the form ids the concession already named.
async function findPublicationFormIdsWithDocument(
    publicationFormIds: readonly string[],
): Promise<ReadonlySet<string>> {
    if (publicationFormIds.length === 0) {
        return new Set();
    }

    const forms = await getDatabaseClient().publicationForm.findMany({
        where: {
            id: { in: [...publicationFormIds] },
            exportedDocumentId: { not: null },
        },
        select: { id: true },
    });

    return new Set(forms.map((form) => form.id));
}

// `@ignore` on Document's back-relation to ConcessionDocumentEntry (Document is
// a building block) drops the relation from the generated client on both sides,
// so the entry exposes `documentId` as a scalar but no `document` field to nest
// a select through. File names are resolved with a lookup keyed by those ids.
async function findDocumentNamesById(
    documentIds: readonly string[],
): Promise<Map<string, string>> {
    if (documentIds.length === 0) {
        return new Map();
    }

    const documents = await getDatabaseClient().document.findMany({
        where: { id: { in: [...documentIds] } },
        select: { id: true, name: true },
    });

    return new Map(documents.map((document) => [document.id, document.name]));
}
