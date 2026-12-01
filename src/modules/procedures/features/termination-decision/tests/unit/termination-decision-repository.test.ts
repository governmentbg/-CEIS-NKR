import { beforeEach, describe, expect, it, vi } from "vitest";

const { findUniqueMock, getDatabaseClientMock, updateMock } = vi.hoisted(
    () => ({
        findUniqueMock: vi.fn(),
        getDatabaseClientMock: vi.fn(),
        updateMock: vi.fn(),
    }),
);

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        getDatabaseClient: getDatabaseClientMock,
    }),
);

import { Prisma } from "@/generated/prisma/client";
import { TerminationDecision } from "../../domain/termination-decision";
import { TerminationDecisionStatus } from "../../domain/termination-decision-status";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

const decisionId = "019ee082-2000-7000-a92b-02af505a2bb6";
const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const loadedAt = new Date("2026-10-01T08:00:00.000Z");

function storedRow(overrides: Record<string, unknown> = {}) {
    return {
        id: decisionId,
        procedureId,
        isForProcedureAboveEuropeanThreshold: false,
        isForOpenProcedure: true,
        status: TerminationDecisionStatus.Draft,
        terminationDecisionType: null,
        terminationLegalBasis: null,
        additionalLegalBasis: null,
        factualCircumstances: null,
        motives: null,
        additionalDispositiveItems: [],
        newProcedureConcessionName: null,
        newProcedureOpeningNoticeType: null,
        hasContractEntryConditions: null,
        contractEntryConditions: null,
        repeatProcedureConditionType: null,
        openingNoticeChanges: null,
        documentationChanges: null,
        approvalActAuthority: null,
        approvalActNumber: null,
        approvalActDate: null,
        signatoryName: null,
        signedTerminationDecisionDocumentId: null,
        decisionNumber: null,
        decisionDate: null,
        createdAt: loadedAt,
        updatedAt: loadedAt,
        ...overrides,
    };
}

function entityLoadedAt(updatedAt: Date | undefined): TerminationDecision {
    return new TerminationDecision({
        ...storedRow({
            contractEntryConditions: [],
            openingNoticeChanges: [],
            documentationChanges: [],
        }),
        updatedAt,
    } as never);
}

beforeEach(() => {
    vi.clearAllMocks();
    getDatabaseClientMock.mockReturnValue({
        terminationDecision: { findUnique: findUniqueMock, update: updateMock },
    });
});

describe("terminationDecisionRepository", () => {
    describe("findById", () => {
        describe("success", () => {
            it("reads the list fields of a stored decision that has none as empty lists", async () => {
                // Arrange
                findUniqueMock.mockResolvedValue(storedRow());

                // Act
                const decision =
                    await terminationDecisionRepository.findById(decisionId);

                // Assert
                expect(findUniqueMock).toHaveBeenCalledWith({
                    where: { id: decisionId },
                });
                expect(decision?.id).toBe(decisionId);
                expect(decision?.contractEntryConditions).toEqual([]);
                expect(decision?.openingNoticeChanges).toEqual([]);
                expect(decision?.documentationChanges).toEqual([]);
            });

            it("returns null when no decision has the id", async () => {
                // Arrange
                findUniqueMock.mockResolvedValue(null);

                // Act
                const decision =
                    await terminationDecisionRepository.findById(decisionId);

                // Assert
                expect(decision).toBeNull();
            });
        });
    });

    describe("updateIfUnchanged", () => {
        describe("failure", () => {
            it("rejects a decision that was not loaded from the database", async () => {
                // Arrange
                const decision = entityLoadedAt(undefined);

                // Act
                const responsePromise =
                    terminationDecisionRepository.updateIfUnchanged(decision);

                // Assert
                await expect(responsePromise).rejects.toThrow(
                    "An optimistic termination decision update requires an entity loaded from the database.",
                );
                expect(updateMock).not.toHaveBeenCalled();
            });

            it("returns null when the decision changed since it was loaded", async () => {
                // Arrange
                const decision = entityLoadedAt(loadedAt);
                updateMock.mockRejectedValue(
                    new Prisma.PrismaClientKnownRequestError(
                        "Record to update not found.",
                        { code: "P2025", clientVersion: "test" },
                    ),
                );

                // Act
                const saved =
                    await terminationDecisionRepository.updateIfUnchanged(
                        decision,
                    );

                // Assert
                expect(updateMock).toHaveBeenCalledWith(
                    expect.objectContaining({
                        where: { id: decisionId, updatedAt: loadedAt },
                    }),
                );
                expect(saved).toBeNull();
            });

            it("rethrows a database error that is not a stale version", async () => {
                // Arrange
                const decision = entityLoadedAt(loadedAt);
                const databaseError = new Error("connection lost");
                updateMock.mockRejectedValue(databaseError);

                // Act
                const responsePromise =
                    terminationDecisionRepository.updateIfUnchanged(decision);

                // Assert
                await expect(responsePromise).rejects.toBe(databaseError);
            });
        });
    });
});
