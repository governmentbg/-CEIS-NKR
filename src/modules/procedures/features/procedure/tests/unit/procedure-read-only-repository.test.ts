import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as database from "@/building-blocks/infrastructure/database";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import {
    ProcedureStatus,
    publishedProcedureStatuses,
} from "../../domain/procedure-status";
import { ProcedureType } from "../../domain/procedure-type";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";

const mocks = {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    count: vi.fn(),
};

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const amendmentId = "019ee082-2000-7000-a92b-02af505a2bb6";
const openingDecisionId = "019ee082-3000-7000-a92b-03af505a2bb6";
const concedentOrganizationId = "019ee082-0000-7000-a92b-00af505a2bb6";
const concedentNameOrganizationId = "019ee082-7000-7000-a92b-07af505a2bb6";
const publicationNumber = "2026/S 100-123456";
const concessionName = "Tunnel concession";
const noticePublishedFrom = new Date("2026-01-01T00:00:00.000Z");
const noticePublishedBefore = new Date("2026-06-01T00:00:00.000Z");

const publishedStatusFilter = {
    amendmentOfProcedureId: null,
    status: { in: [...publishedProcedureStatuses] },
};

function buildListQuery(overrides: Record<string, unknown> = {}) {
    return {
        page: 1,
        pageSize: 10,
        order: "asc",
        concedentOrganizationId,
        ...overrides,
    } as never;
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(database, "getDatabaseClient").mockReturnValue({
        procedure: {
            findMany: mocks.findMany,
            findFirst: mocks.findFirst,
            findUnique: mocks.findUnique,
            count: mocks.count,
        },
    } as unknown as ReturnType<typeof database.getDatabaseClient>);
    mocks.findMany.mockResolvedValue([]);
    mocks.count.mockResolvedValue(0);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("procedureReadOnlyRepository", () => {
    describe("success", () => {
        it("narrows the public listing by every criterion supplied", async () => {
            // Arrange
            const criteria = {
                concessionName,
                concedentNameMatchOrganizationIds: [
                    concedentNameOrganizationId,
                ],
                concessionKinds: ["municipal"],
                procedureTypes: [ProcedureType.Open],
                subjectTypes: [ConcessionSubjectType.Construction],
                isAboveEuropeanThreshold: true,
                noticePublishedFrom,
                noticePublishedBefore,
            } as const;

            // Act
            await procedureReadOnlyRepository.findPubliclyVisible(criteria);

            // Assert
            const [{ where }] = mocks.findMany.mock.calls[0];
            expect(where.AND[0].AND).toEqual([
                publishedStatusFilter,
                {
                    concessionName: {
                        contains: concessionName,
                        mode: "insensitive",
                    },
                },
                {
                    OR: [
                        {
                            concedentOrganizationId: {
                                in: [concedentNameOrganizationId],
                            },
                        },
                        {
                            jointConcedents: {
                                some: {
                                    organizationId: {
                                        in: [concedentNameOrganizationId],
                                    },
                                },
                            },
                        },
                    ],
                },
                { OR: [{ jointConcedents: { none: {} } }] },
                { procedureType: { in: [ProcedureType.Open] } },
                {
                    concessionSubjectType: {
                        in: [ConcessionSubjectType.Construction],
                    },
                },
                { isAboveEuropeanThreshold: true },
            ]);
        });

        it("lists every published procedure when no name or kind filter is supplied", async () => {
            // Arrange
            const criteria = { noticePublishedFrom, noticePublishedBefore };

            // Act
            await procedureReadOnlyRepository.findPubliclyVisible(criteria);

            // Assert
            const [{ where }] = mocks.findMany.mock.calls[0];
            expect(where.AND[0].AND).toEqual([publishedStatusFilter]);
        });

        it("returns the publicly visible procedure with its registry file number", async () => {
            // Arrange
            mocks.findFirst.mockResolvedValue({
                id: procedureId,
                concessionName,
                batch: { publicationNumber },
            });

            // Act
            const procedure =
                await procedureReadOnlyRepository.findPubliclyVisibleById(
                    procedureId,
                );

            // Assert
            expect(procedure).toEqual({
                id: procedureId,
                concessionName,
                publicationNumber,
            });
        });

        it("reports no publication number for a publicly visible procedure without a registry file", async () => {
            // Arrange
            mocks.findFirst.mockResolvedValue({
                id: procedureId,
                concessionName,
                batch: null,
            });

            // Act
            const procedure =
                await procedureReadOnlyRepository.findPubliclyVisibleById(
                    procedureId,
                );

            // Assert
            expect(procedure).toEqual({
                id: procedureId,
                concessionName,
                publicationNumber: null,
            });
        });

        it("returns null when no publicly visible procedure has the id", async () => {
            // Arrange
            mocks.findFirst.mockResolvedValue(null);

            // Act
            const procedure =
                await procedureReadOnlyRepository.findPubliclyVisibleById(
                    procedureId,
                );

            // Assert
            expect(mocks.findFirst).toHaveBeenCalledTimes(1);
            expect(procedure).toBeNull();
        });

        it("orders the list by status when asked to", async () => {
            // Arrange
            const query = buildListQuery({ sortBy: "status" });

            // Act
            await procedureReadOnlyRepository.findAll(query);

            // Assert
            expect(mocks.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    orderBy: [{ status: "asc" }, { id: "asc" }],
                }),
            );
        });

        it("orders the list by approval threshold when asked to", async () => {
            // Arrange
            const query = buildListQuery({
                sortBy: "isAboveEuropeanThreshold",
            });

            // Act
            await procedureReadOnlyRepository.findAll(query);

            // Assert
            expect(mocks.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    orderBy: [
                        { isAboveEuropeanThreshold: "asc" },
                        { id: "asc" },
                    ],
                }),
            );
        });

        it("orders the list by creation time when asked to", async () => {
            // Arrange
            const query = buildListQuery({
                sortBy: "createdAt",
                order: "desc",
            });

            // Act
            await procedureReadOnlyRepository.findAll(query);

            // Assert
            expect(mocks.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                }),
            );
        });

        it("limits the list to the requested statuses", async () => {
            // Arrange
            const statuses = [ProcedureStatus.Draft, ProcedureStatus.Open];
            const query = buildListQuery({ statuses });

            // Act
            await procedureReadOnlyRepository.findAll(query);

            // Assert
            expect(mocks.count).toHaveBeenCalledWith({
                where: {
                    AND: [
                        {
                            concedentOrganizationId,
                            amendmentOfProcedureId: null,
                        },
                        { status: { not: ProcedureStatus.Deleted } },
                        { status: { in: statuses } },
                    ],
                },
            });
        });

        it("returns null when the procedure to read the amendment context of does not exist", async () => {
            // Arrange
            mocks.findUnique.mockResolvedValue(null);

            // Act
            const context =
                await procedureReadOnlyRepository.findAmendmentContext(
                    procedureId,
                );

            // Assert
            expect(context).toBeNull();
        });

        it("returns null when the procedure to read the decisions navigation of does not exist", async () => {
            // Arrange
            mocks.findUnique.mockResolvedValue(null);

            // Act
            const nav =
                await procedureReadOnlyRepository.findDecisionsNav(procedureId);

            // Assert
            expect(nav).toBeNull();
        });

        it("reports no current amendment decision for an amendment that has none yet", async () => {
            // Arrange
            const appliedDecision = {
                id: amendmentId,
                decisionNumber: "1",
                decisionDate: null,
            };
            mocks.findUnique.mockResolvedValue({
                concedentOrganizationId,
                isMigrated: false,
                repeatOfProcedureId: null,
                openingDecision: null,
                amendmentDecisions: [],
                amendmentOf: {
                    isMigrated: false,
                    repeatOfProcedureId: null,
                    openingDecision: { id: openingDecisionId },
                    amendmentDecisions: [appliedDecision],
                },
            });

            // Act
            const nav =
                await procedureReadOnlyRepository.findDecisionsNav(amendmentId);

            // Assert
            expect(nav).toEqual({
                concedentOrganizationId,
                hasOpeningDecision: true,
                isRepeat: false,
                isMigrated: false,
                appliedAmendmentDecisions: [appliedDecision],
                currentAmendmentDecision: null,
            });
        });

        it("reports the predecessor's termination decision as the opening act of an amendment of a repeat", async () => {
            // Arrange
            const repeatOfProcedureId = "019ee082-1de6-7000-a92b-01af505a2bc9";
            mocks.findUnique.mockResolvedValue({
                concedentOrganizationId,
                isMigrated: false,
                repeatOfProcedureId: null,
                openingDecision: null,
                amendmentDecisions: [],
                amendmentOf: {
                    isMigrated: false,
                    repeatOfProcedureId,
                    openingDecision: null,
                    amendmentDecisions: [],
                },
            });

            // Act
            const nav =
                await procedureReadOnlyRepository.findDecisionsNav(amendmentId);

            // Assert
            expect(nav).toMatchObject({
                hasOpeningDecision: true,
                isRepeat: true,
            });
        });

        it("reports no opening decision for a migrated procedure published by the previous registry", async () => {
            // Arrange
            mocks.findUnique.mockResolvedValue({
                concedentOrganizationId,
                isMigrated: true,
                repeatOfProcedureId: null,
                openingDecision: null,
                amendmentDecisions: [],
                amendmentOf: null,
            });

            // Act
            const nav =
                await procedureReadOnlyRepository.findDecisionsNav(procedureId);

            // Assert
            expect(nav).toMatchObject({
                hasOpeningDecision: false,
                isMigrated: true,
            });
        });
    });
});
