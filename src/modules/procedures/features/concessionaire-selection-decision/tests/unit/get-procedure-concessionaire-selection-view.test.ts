import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { success } from "@/building-blocks/domain/result";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";

const { getProcedureMock, requirePermissionsMock, findAllByProcedureIdMock } =
    vi.hoisted(() => ({
        getProcedureMock: vi.fn(),
        requirePermissionsMock: vi.fn(),
        findAllByProcedureIdMock: vi.fn(),
    }));

vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/authorization")
        >()),
        authorizationService: {
            requirePermissions: requirePermissionsMock,
        },
    }),
);

vi.mock("../../../procedure", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../../procedure")>()),
    getProcedure: getProcedureMock,
}));

vi.mock(
    "../../infrastructure/concessionaire-selection-decision-repository",
    () => ({
        concessionaireSelectionDecisionRepository: {
            findAllByProcedureId: findAllByProcedureIdMock,
        },
    }),
);

import { ProcedureStatus } from "../../../procedure";
import { getProcedureConcessionaireSelectionView } from "../../application/get-procedure-concessionaire-selection-view/get-procedure-concessionaire-selection-view";

const procedureId = createUuid();
const concedentOrganizationId = createUuid();

function buildProcedure(evaluating: boolean) {
    return {
        id: procedureId,
        concedentOrganizationId,
        ensureOpen: vi.fn(() =>
            evaluating
                ? success()
                : { isSuccess: false as const, error: {} as never },
        ),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    requirePermissionsMock.mockResolvedValue(undefined);
    findAllByProcedureIdMock.mockResolvedValue([]);
});

describe("getProcedureConcessionaireSelectionView", () => {
    describe("success", () => {
        it("offers to start the first-ranked selection while the procedure is open", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(buildProcedure(true));

            // Act
            const view =
                await getProcedureConcessionaireSelectionView(procedureId);

            // Assert
            expect(requirePermissionsMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    organizationId: concedentOrganizationId,
                }),
            );
            expect(view).toEqual({
                procedureId,
                concedentOrganizationId,
                canStartSelection: true,
                canStartSecondRankSelection: false,
                decisions: [],
            });
        });

        it("offers to start the first-ranked selection, to be shown locked, while a migrated procedure awaiting enrichment is open", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue({
                ...buildProcedure(false),
                isAwaitingEnrichment: true,
                status: ProcedureStatus.Open,
            });

            // Act
            const view =
                await getProcedureConcessionaireSelectionView(procedureId);

            // Assert
            expect(view.canStartSelection).toBe(true);
        });

        it("returns false for canStartSelection while a migrated procedure awaiting enrichment is suspended", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue({
                ...buildProcedure(false),
                isAwaitingEnrichment: true,
                status: ProcedureStatus.Suspended,
            });

            // Act
            const view =
                await getProcedureConcessionaireSelectionView(procedureId);

            // Assert
            expect(view.canStartSelection).toBe(false);
        });

        it("lists the existing decisions with whether each one can still be deleted", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(buildProcedure(false));
            const decisionId = createUuid();
            findAllByProcedureIdMock.mockResolvedValue([
                {
                    id: decisionId,
                    kind: ConcessionaireSelectionDecisionKind.SecondRanked,
                    isDeletable: true,
                },
            ]);

            // Act
            const view =
                await getProcedureConcessionaireSelectionView(procedureId);

            // Assert
            expect(view.canStartSelection).toBe(false);
            expect(view.decisions).toEqual([
                {
                    id: decisionId,
                    kind: ConcessionaireSelectionDecisionKind.SecondRanked,
                    isDeletable: true,
                },
            ]);
        });

        it("returns an empty selection view without authorizing when the procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const view =
                await getProcedureConcessionaireSelectionView(procedureId);

            // Assert
            expect(view).toEqual({
                procedureId,
                concedentOrganizationId: null,
                canStartSelection: false,
                canStartSecondRankSelection: false,
                decisions: [],
            });
            expect(requirePermissionsMock).not.toHaveBeenCalled();
            expect(findAllByProcedureIdMock).not.toHaveBeenCalled();
        });
    });
});
