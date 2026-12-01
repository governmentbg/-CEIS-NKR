import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/authorization")
        >()),
        authorizationService: { requirePermissions: vi.fn() },
    }),
);
vi.mock("../../../procedure", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../../procedure")>()),
    getProcedure: vi.fn(),
}));
vi.mock("../../infrastructure/termination-decision-repository", () => ({
    terminationDecisionRepository: { findByProcedureId: vi.fn() },
}));

import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { getProcedure } from "../../../procedure";
import { getProcedureTerminationView } from "../../application/get-procedure-termination-view/get-procedure-termination-view";
import {
    TerminationDecision,
    type TerminationDecisionProps,
} from "../../domain/termination-decision";
import { TerminationDecisionStatus } from "../../domain/termination-decision-status";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

const getProcedureMock = vi.mocked(getProcedure);
const requirePermissionsMock = vi.mocked(
    authorizationService.requirePermissions,
);
const findDecisionMock = vi.mocked(
    terminationDecisionRepository.findByProcedureId,
);

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const terminationDecisionId = "019ee082-1de6-7000-a92b-01af505a2bb8";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getProcedureTerminationView", () => {
    describe("success", () => {
        it("reports that no termination can start for a procedure that does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const view = await getProcedureTerminationView(procedureId);

            // Assert
            expect(view).toEqual({
                procedureId,
                canStartTermination: false,
                terminationDecisionId: null,
                isTerminationDecisionDeletable: false,
            });
            expect(requirePermissionsMock).not.toHaveBeenCalled();
            expect(findDecisionMock).not.toHaveBeenCalled();
        });

        it("offers to start the termination, to be shown locked, while a migrated procedure awaits enrichment", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue({
                id: procedureId,
                concedentOrganizationId: "019ee082-1de6-7000-a92b-01af505a2bb7",
                isAwaitingEnrichment: true,
                ensureTerminable: vi.fn(() => ({
                    isSuccess: false as const,
                    error: {} as never,
                })),
            } as never);
            findDecisionMock.mockResolvedValue(null);

            // Act
            const view = await getProcedureTerminationView(procedureId);

            // Assert
            expect(view).toEqual({
                procedureId,
                canStartTermination: true,
                terminationDecisionId: null,
                isTerminationDecisionDeletable: false,
            });
        });

        it.each([
            [TerminationDecisionStatus.SentForApproval, true],
            [TerminationDecisionStatus.Approved, false],
        ])(
            "reports whether an existing decision in %s is deletable (%s)",
            async (status, isDeletable) => {
                // Arrange
                getProcedureMock.mockResolvedValue({
                    id: procedureId,
                    concedentOrganizationId:
                        "019ee082-1de6-7000-a92b-01af505a2bb7",
                    isAwaitingEnrichment: false,
                    ensureTerminable: vi.fn(() => ({
                        isSuccess: true as const,
                    })),
                } as never);
                const terminationDecision = new TerminationDecision({
                    id: terminationDecisionId,
                    status,
                } as TerminationDecisionProps);
                findDecisionMock.mockResolvedValue(terminationDecision);

                // Act
                const view = await getProcedureTerminationView(procedureId);

                // Assert
                expect(view).toEqual({
                    procedureId,
                    canStartTermination: false,
                    terminationDecisionId,
                    isTerminationDecisionDeletable: isDeletable,
                });
            },
        );
    });
});
