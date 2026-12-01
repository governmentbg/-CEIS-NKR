import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";

const { databaseClientMock } = vi.hoisted(() => ({
    databaseClientMock: {
        amendmentDecision: {
            findUnique: vi.fn(),
            findFirst: vi.fn(),
            update: vi.fn(),
        },
    },
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        getDatabaseClient: () => databaseClientMock,
    }),
);

import type { AmendmentDecision } from "../../domain/amendment-decision";
import { amendmentDecisionRepository } from "../../infrastructure/amendment-decision-repository";

function buildRow(documentationChanges: unknown[] | null) {
    return {
        id: createUuid(),
        procedureId: createUuid(),
        status: "DRAFT",
        legalBasisCorrection: [],
        additionalLegalBasis: null,
        factualCircumstances: null,
        hasDocumentationChanges: null,
        documentationChanges,
        additionalDispositiveItems: [],
        signatoryName: null,
        signedAmendmentDecisionDocumentId: null,
        decisionNumber: null,
        decisionDate: null,
        createdAt: new Date("2026-10-01T00:00:00.000Z"),
        updatedAt: new Date("2026-10-01T00:00:00.000Z"),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("amendmentDecisionRepository", () => {
    describe("success", () => {
        it("reads a decision without documentation changes as having none", async () => {
            // Arrange
            const row = buildRow(null);
            databaseClientMock.amendmentDecision.findUnique.mockResolvedValue(
                row,
            );

            // Act
            const decision = await amendmentDecisionRepository.findById(row.id);

            // Assert
            expect(decision?.id).toBe(row.id);
            expect(decision?.documentationChanges).toEqual([]);
        });

        it("returns null when the procedure has no decision", async () => {
            // Arrange
            const procedureId = createUuid();
            databaseClientMock.amendmentDecision.findFirst.mockResolvedValue(
                null,
            );

            // Act
            const decision =
                await amendmentDecisionRepository.findByProcedureId(
                    procedureId,
                );

            // Assert
            expect(decision).toBeNull();
            expect(
                databaseClientMock.amendmentDecision.findFirst,
            ).toHaveBeenCalledWith(
                expect.objectContaining({ where: { procedureId } }),
            );
        });
    });

    describe("failure", () => {
        it("refuses an optimistic update of a decision that was not loaded from the database", async () => {
            // Arrange
            const unsaved = {
                id: createUuid(),
                updatedAt: undefined,
            } as unknown as AmendmentDecision;

            // Act
            const updating =
                amendmentDecisionRepository.updateIfUnchanged(unsaved);

            // Assert
            await expect(updating).rejects.toThrow(
                "An optimistic amendment decision update requires an entity loaded from the database.",
            );
            expect(
                databaseClientMock.amendmentDecision.update,
            ).not.toHaveBeenCalled();
        });

        it("rethrows a database error raised by an optimistic update", async () => {
            // Arrange
            const row = buildRow([]);
            databaseClientMock.amendmentDecision.findUnique.mockResolvedValue(
                row,
            );
            const decision = await amendmentDecisionRepository.findById(row.id);
            const databaseError = new Error("connection reset");
            databaseClientMock.amendmentDecision.update.mockRejectedValue(
                databaseError,
            );

            // Act
            const updating = amendmentDecisionRepository.updateIfUnchanged(
                decision as AmendmentDecision,
            );

            // Assert
            await expect(updating).rejects.toBe(databaseError);
        });
    });
});
