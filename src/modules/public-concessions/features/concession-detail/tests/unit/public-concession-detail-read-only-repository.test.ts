import { beforeEach, describe, expect, it, vi } from "vitest";

const { databaseClientMock } = vi.hoisted(() => ({
    databaseClientMock: {
        concession: { findFirst: vi.fn() },
        concessionDocument: { findMany: vi.fn() },
        publicationForm: { findMany: vi.fn() },
        document: { findMany: vi.fn() },
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => databaseClientMock,
    registerAuditActorSessionResolver: vi.fn(),
}));

import { publicConcessionDetailReadOnlyRepository } from "../../infrastructure/public-concession-detail-read-only-repository";

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const documentId = "019ee082-1de6-7000-a92b-01af505a2bb7";
const missingFileId = "019ee082-1de6-7000-a92b-01af505a2bb8";
const publishedAt = new Date("2026-07-11T09:00:00.000Z");
const entryCreatedAt = new Date("2026-07-12T10:00:00.000Z");
const awardNoticePublicationFormId = "019ee082-1de6-7000-a92b-01af505a2bc0";
const snapshotConcedentName = "Кмет на община Тестова";

function buildPublication(overrides: Record<string, unknown> = {}) {
    return {
        id: "019ee082-1de6-7000-a92b-01af505a2bbf",
        kind: "AWARD_NOTICE",
        formKey: "bg:zuchk-concession-award-notice",
        publishedAt,
        publicationFormId: awardNoticePublicationFormId,
        stateGazetteIssueNumber: null,
        stateGazetteIssueDate: null,
        ...overrides,
    };
}

function buildConcession(
    overrides: {
        concedent?: unknown;
        publications?: unknown[];
        hiddenBasicData?: Record<string, unknown>;
    } = {},
) {
    return {
        id: concessionId,
        publicationNumber: "BG-2026-000371",
        concessionName: "Концесия за морски плаж",
        status: "OPEN",
        law: "ZUCHK",
        origin: "PROCEDURE",
        isAboveEuropeanThreshold: true,
        concessionSubjectType: "SEA_BEACH",
        subjectShortDescription: null,
        objectShortDescription: null,
        concessionTerritory: null,
        placesOfPerformance: null,
        concessionaireName: "Морски плажове ЕООД",
        contractValueEur: null,
        contractSignedOn: null,
        contractStartsOn: null,
        contractDurationMonths: null,
        terminatedOn: null,
        procedureId: null,
        procedurePublicationNumber: null,
        concedentName: snapshotConcedentName,
        organization: { concedent: overrides.concedent ?? null },
        jointConcedents: [],
        publications: overrides.publications ?? [],
        ...overrides.hiddenBasicData,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    databaseClientMock.publicationForm.findMany.mockResolvedValue([]);
});

describe("publicConcessionDetailReadOnlyRepository.findDetailById", () => {
    describe("success", () => {
        it("states the concession's own concedent name and leaves the concedent type empty when the organization carries no concedent record", async () => {
            // Arrange
            databaseClientMock.concession.findFirst.mockResolvedValue(
                buildConcession({ publications: [buildPublication()] }),
            );

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail).toEqual(
                expect.objectContaining({
                    id: concessionId,
                    concedentName: snapshotConcedentName,
                    concedentType: null,
                    jointConcedentNames: [],
                    openedAt: publishedAt,
                }),
            );
            expect(detail?.publications).toHaveLength(1);
        });

        it("dates the opening by an internal-only Формуляр without listing it among the publications", async () => {
            // Arrange
            databaseClientMock.concession.findFirst.mockResolvedValue(
                buildConcession({
                    publications: [
                        buildPublication({
                            formKey: "bg:zpb-open-concession-lot",
                        }),
                    ],
                }),
            );

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail?.openedAt).toEqual(publishedAt);
            expect(detail?.publications).toEqual([]);
            expect(
                databaseClientMock.publicationForm.findMany,
            ).not.toHaveBeenCalled();
        });

        it("leaves the opening date empty for a migrated concession without a published award notice", async () => {
            // Arrange
            databaseClientMock.concession.findFirst.mockResolvedValue(
                buildConcession(),
            );

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail).toEqual(
                expect.objectContaining({
                    id: concessionId,
                    openedAt: null,
                    publications: [],
                }),
            );
        });

        it("leaves out every hidden basic-data value of a special-law concession although its columns still hold them", async () => {
            // Arrange
            databaseClientMock.concession.findFirst.mockResolvedValue(
                buildConcession({
                    hiddenBasicData: {
                        subjectShortDescription: "Остаряло описание",
                        objectShortDescription: "Остарял обект",
                        concessionTerritory: "Остаряла територия",
                        placesOfPerformance: [
                            { settlement: "00151", municipality: "BGS04" },
                        ],
                        contractValueEur: { toNumber: () => 1000 },
                        contractValueBgn: { toNumber: () => 1955.83 },
                        contractSignedOn: publishedAt,
                        contractStartsOn: publishedAt,
                        contractDurationMonths: 60,
                    },
                }),
            );

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail).toEqual(
                expect.objectContaining({
                    concessionName: "Концесия за морски плаж",
                    law: "ZUCHK",
                    concessionSubjectType: "SEA_BEACH",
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
                }),
            );
        });

        it("returns no detail when the concession is not publicly visible", async () => {
            // Arrange
            databaseClientMock.concession.findFirst.mockResolvedValue(null);

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail).toBeNull();
        });
    });
});

describe("publicConcessionDetailReadOnlyRepository.findPublicDocumentsById", () => {
    describe("success", () => {
        it("drops a document whose every version is private and leaves an unresolved file name empty", async () => {
            // Arrange
            databaseClientMock.concessionDocument.findMany.mockResolvedValue([
                {
                    id: "019ee082-1de6-7000-a92b-01af505a2bb9",
                    type: "CONTRACT_ORIGINAL",
                    description: null,
                    entries: [],
                },
                {
                    id: documentId,
                    type: "CONTRACT_ANNEX",
                    description: "Приложение № 1",
                    entries: [
                        {
                            id: "019ee082-1de6-7000-a92b-01af505a2bba",
                            documentId: missingFileId,
                            activeUntil: null,
                            createdAt: entryCreatedAt,
                        },
                    ],
                },
            ]);
            databaseClientMock.document.findMany.mockResolvedValue([]);

            // Act
            const documents =
                await publicConcessionDetailReadOnlyRepository.findPublicDocumentsById(
                    concessionId,
                );

            // Assert
            expect(documents).toEqual([
                {
                    id: documentId,
                    type: "CONTRACT_ANNEX",
                    description: "Приложение № 1",
                    versions: [
                        {
                            entryId: "019ee082-1de6-7000-a92b-01af505a2bba",
                            documentName: "",
                            isCurrent: true,
                            publishedAt: entryCreatedAt,
                        },
                    ],
                },
            ]);
            expect(databaseClientMock.document.findMany).toHaveBeenCalledWith({
                where: { id: { in: [missingFileId] } },
                select: { id: true, name: true },
            });
        });
    });
});
