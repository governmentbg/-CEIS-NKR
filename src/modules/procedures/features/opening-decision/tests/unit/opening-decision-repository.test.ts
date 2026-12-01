import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: vi.fn(),
}));

import { createUuid } from "@/building-blocks/domain/ids";
import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import { Prisma } from "@/generated/prisma/client";
import { OpeningDecision } from "../../domain/opening-decision";
import { OpeningDecisionAnnouncementType } from "../../domain/opening-decision-announcement-type";
import { OpeningDecisionStatus } from "../../domain/opening-decision-status";
import { openingDecisionRepository } from "../../infrastructure/opening-decision-repository";

const findUniqueMock = vi.fn();
const updateMock = vi.fn();

const openingDecisionId = createUuid();
const procedureId = createUuid();
const updatedAt = new Date("2026-10-01T08:00:00.000Z");
const createdAt = new Date("2026-09-30T08:00:00.000Z");

function buildRow(overrides: Record<string, unknown> = {}) {
    return {
        id: openingDecisionId,
        procedureId,
        isForProcedureAboveEuropeanThreshold: false,
        status: OpeningDecisionStatus.Draft,
        announcementType: OpeningDecisionAnnouncementType.National,
        additionalLegalBasis: null,
        hasEntryConditions: false,
        entryConditions: [],
        additionalOperativeClauses: [],
        approvalActAuthority: null,
        approvalActNumber: null,
        approvalActDate: null,
        signatoryName: null,
        signedOpeningDecisionDocumentId: null,
        decisionNumber: null,
        decisionDate: null,
        createdAt,
        updatedAt,
        ...overrides,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDatabaseClient).mockReturnValue({
        openingDecision: { findUnique: findUniqueMock, update: updateMock },
    } as never);
});

describe("openingDecisionRepository.findById", () => {
    describe("success", () => {
        it("returns null when no decision has the given id", async () => {
            // Arrange
            findUniqueMock.mockResolvedValue(null);

            // Act
            const decision =
                await openingDecisionRepository.findById(openingDecisionId);

            // Assert
            expect(decision).toBeNull();
        });

        it("reconstitutes a stored decision without entry conditions as an empty list", async () => {
            // Arrange
            findUniqueMock.mockResolvedValue(
                buildRow({ entryConditions: null }),
            );

            // Act
            const decision =
                await openingDecisionRepository.findById(openingDecisionId);

            // Assert
            expect(decision).toBeInstanceOf(OpeningDecision);
            expect(decision?.entryConditions).toEqual([]);
        });
    });
});

describe("openingDecisionRepository.updateIfUnchanged", () => {
    describe("success", () => {
        it("returns null when the decision changed since it was loaded", async () => {
            // Arrange
            findUniqueMock.mockResolvedValue(buildRow());
            const decision =
                await openingDecisionRepository.findById(openingDecisionId);
            updateMock.mockRejectedValue(
                new Prisma.PrismaClientKnownRequestError(
                    "Record to update not found.",
                    { code: "P2025", clientVersion: "test" },
                ),
            );

            // Act
            const result = await openingDecisionRepository.updateIfUnchanged(
                decision as OpeningDecision,
            );

            // Assert
            expect(result).toBeNull();
            expect(updateMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { id: openingDecisionId, updatedAt },
                }),
            );
        });
    });

    describe("failure", () => {
        it("rejects a decision that was not loaded from the database", async () => {
            // Arrange
            const decision = new OpeningDecision(
                buildRow({ updatedAt: undefined }) as never,
            );

            // Act
            const act = openingDecisionRepository.updateIfUnchanged(decision);

            // Assert
            await expect(act).rejects.toThrow(
                "requires an entity loaded from the database",
            );
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("rethrows a database failure other than a stale write", async () => {
            // Arrange
            findUniqueMock.mockResolvedValue(buildRow());
            const decision =
                await openingDecisionRepository.findById(openingDecisionId);
            const databaseError = new Prisma.PrismaClientKnownRequestError(
                "Connection lost.",
                { code: "P1001", clientVersion: "test" },
            );
            updateMock.mockRejectedValue(databaseError);

            // Act
            const act = openingDecisionRepository.updateIfUnchanged(
                decision as OpeningDecision,
            );

            // Assert
            await expect(act).rejects.toBe(databaseError);
        });
    });
});

describe("openingDecisionRepository.findByProcedureId", () => {
    describe("success", () => {
        it("returns null when the procedure has no opening decision", async () => {
            // Arrange
            findUniqueMock.mockResolvedValue(null);

            // Act
            const decision =
                await openingDecisionRepository.findByProcedureId(procedureId);

            // Assert
            expect(decision).toBeNull();
            expect(findUniqueMock).toHaveBeenCalledWith({
                where: { procedureId },
            });
        });
    });
});
