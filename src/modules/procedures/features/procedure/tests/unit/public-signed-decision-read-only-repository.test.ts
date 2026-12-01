import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as database from "@/building-blocks/infrastructure/database";
import { ProcedureStatus } from "../../domain/procedure-status";
import { SignedDecisionKind } from "../../domain/signed-decision-kind";
import { publicSignedDecisionReadOnlyRepository } from "../../infrastructure/public-signed-decision-read-only-repository";

const mocks = {
    openingDecisionFindUnique: vi.fn(),
    amendmentDecisionFindUnique: vi.fn(),
    concessionaireSelectionDecisionFindUnique: vi.fn(),
    terminationDecisionFindUnique: vi.fn(),
};

const decisionId = "019ee082-2000-7000-a92b-02af505a2bb6";
const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const signedDocumentId = "019ee082-3000-7000-a92b-03af505a2bb6";

function buildDecisionRow(overrides: Record<string, unknown> = {}) {
    return {
        status: "SIGNED",
        procedure: {
            id: procedureId,
            status: ProcedureStatus.Open,
            amendmentOfProcedureId: null,
        },
        ...overrides,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(database, "getDatabaseClient").mockReturnValue({
        openingDecision: { findUnique: mocks.openingDecisionFindUnique },
        amendmentDecision: { findUnique: mocks.amendmentDecisionFindUnique },
        concessionaireSelectionDecision: {
            findUnique: mocks.concessionaireSelectionDecisionFindUnique,
        },
        terminationDecision: {
            findUnique: mocks.terminationDecisionFindUnique,
        },
    } as unknown as ReturnType<typeof database.getDatabaseClient>);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("publicSignedDecisionReadOnlyRepository", () => {
    describe("success", () => {
        it("returns the signed document of a signed amendment decision", async () => {
            // Arrange
            mocks.amendmentDecisionFindUnique.mockResolvedValue(
                buildDecisionRow({
                    signedAmendmentDecisionDocumentId: signedDocumentId,
                }),
            );

            // Act
            const target =
                await publicSignedDecisionReadOnlyRepository.findSignedDecisionDownloadTarget(
                    {
                        kind: SignedDecisionKind.Amendment,
                        decisionId,
                    },
                );

            // Assert
            expect(mocks.amendmentDecisionFindUnique).toHaveBeenCalledWith(
                expect.objectContaining({ where: { id: decisionId } }),
            );
            expect(target).toEqual({
                procedureId,
                procedureStatus: ProcedureStatus.Open,
                isAmendmentWorkingCopy: false,
                documentId: signedDocumentId,
            });
        });

        it("returns null when no amendment decision has the id", async () => {
            // Arrange
            mocks.amendmentDecisionFindUnique.mockResolvedValue(null);

            // Act
            const target =
                await publicSignedDecisionReadOnlyRepository.findSignedDecisionDownloadTarget(
                    {
                        kind: SignedDecisionKind.Amendment,
                        decisionId,
                    },
                );

            // Assert
            expect(target).toBeNull();
        });

        it("returns null when no concessionaire selection decision has the id", async () => {
            // Arrange
            mocks.concessionaireSelectionDecisionFindUnique.mockResolvedValue(
                null,
            );

            // Act
            const target =
                await publicSignedDecisionReadOnlyRepository.findSignedDecisionDownloadTarget(
                    {
                        kind: SignedDecisionKind.ConcessionaireSelection,
                        decisionId,
                    },
                );

            // Assert
            expect(target).toBeNull();
        });

        it("returns null when no termination decision has the id", async () => {
            // Arrange
            mocks.terminationDecisionFindUnique.mockResolvedValue(null);

            // Act
            const target =
                await publicSignedDecisionReadOnlyRepository.findSignedDecisionDownloadTarget(
                    {
                        kind: SignedDecisionKind.Termination,
                        decisionId,
                    },
                );

            // Assert
            expect(target).toBeNull();
        });
    });
});
