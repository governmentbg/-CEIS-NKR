import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const {
    getProcedureMock,
    concessionaireSelectionDecisionRepositoryUpdateMock,
} = vi.hoisted(() => ({
    getProcedureMock: vi.fn(),
    concessionaireSelectionDecisionRepositoryUpdateMock: vi.fn(),
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransaction: vi.fn(<T>(work: () => Promise<T>) => work()),
    }),
);

vi.mock("../../../procedure", () => ({
    getProcedure: getProcedureMock,
}));

vi.mock(
    "../../infrastructure/concessionaire-selection-decision-repository",
    () => ({
        concessionaireSelectionDecisionRepository: {
            update: concessionaireSelectionDecisionRepositoryUpdateMock,
        },
    }),
);

import { updateConcessionaireSelectionDecisionDataUseCase } from "../../application/update-concessionaire-selection-decision-data/update-concessionaire-selection-decision-data";

const procedureId = createUuid();
const concedentOrganizationId = createUuid();
const updateInput = {} as never;

function buildDecision() {
    return {
        procedureId,
        updateData: vi.fn(() => success()),
    };
}

function buildProcedure() {
    return {
        id: procedureId,
        concedentOrganizationId,
        ensureOpen: vi.fn(() => success()),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    getProcedureMock.mockResolvedValue(buildProcedure());
});

describe("updateConcessionaireSelectionDecisionDataUseCase", () => {
    describe("failure", () => {
        it("returns a not-found failure without updating the decision when the procedure does not exist", async () => {
            // Arrange
            const decision = buildDecision();
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result =
                await updateConcessionaireSelectionDecisionDataUseCase(
                    decision as never,
                    updateInput,
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(decision.updateData).not.toHaveBeenCalled();
            expect(
                concessionaireSelectionDecisionRepositoryUpdateMock,
            ).not.toHaveBeenCalled();
        });

        it("returns the procedure's evaluation failure without updating the decision when offers are not being evaluated", async () => {
            // Arrange
            const decision = buildDecision();
            const rejection = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            const procedure = buildProcedure();
            procedure.ensureOpen.mockReturnValue(rejection);
            getProcedureMock.mockResolvedValue(procedure);

            // Act
            const result =
                await updateConcessionaireSelectionDecisionDataUseCase(
                    decision as never,
                    updateInput,
                );

            // Assert
            expect(result).toBe(rejection);
            expect(decision.updateData).not.toHaveBeenCalled();
            expect(
                concessionaireSelectionDecisionRepositoryUpdateMock,
            ).not.toHaveBeenCalled();
        });
    });
});
