import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { expectSuccessResult } from "@/tests/default-assertions";
import { reassignAmendmentDecision } from "../../application/reassign-amendment-decision/reassign-amendment-decision";
import { AmendmentDecision } from "../../domain/amendment-decision";

const { findByProcedureIdMock, reassignToProcedureMock } = vi.hoisted(() => ({
    findByProcedureIdMock: vi.fn(),
    reassignToProcedureMock: vi.fn(),
}));

vi.mock("../../infrastructure/amendment-decision-repository", () => ({
    amendmentDecisionRepository: {
        findByProcedureId: findByProcedureIdMock,
        reassignToProcedure: reassignToProcedureMock,
    },
}));

beforeEach(() => {
    vi.clearAllMocks();
});

describe("reassignAmendmentDecision", () => {
    describe("success", () => {
        it("moves the amendment's decision onto the target procedure", async () => {
            // Arrange
            const amendmentId = createUuid();
            const targetProcedureId = createUuid();
            const createResult = AmendmentDecision.create({
                procedureId: amendmentId,
            });
            expectSuccessResult(createResult);
            const { amendmentDecision } = createResult.value;
            findByProcedureIdMock.mockResolvedValue(amendmentDecision);

            // Act
            const result = await reassignAmendmentDecision({
                amendmentId,
                targetProcedureId,
            });

            // Assert
            expect(result).toEqual({
                moved: true,
                amendmentDecisionId: amendmentDecision.id,
            });
            expect(findByProcedureIdMock).toHaveBeenCalledWith(amendmentId);
            expect(reassignToProcedureMock).toHaveBeenCalledWith(
                amendmentDecision.id,
                targetProcedureId,
            );
        });

        it("returns moved false when the amendment has no decision to move", async () => {
            // Arrange
            const amendmentId = createUuid();
            findByProcedureIdMock.mockResolvedValue(null);

            // Act
            const result = await reassignAmendmentDecision({
                amendmentId,
                targetProcedureId: createUuid(),
            });

            // Assert
            expect(result).toEqual({
                moved: false,
                amendmentDecisionId: null,
            });
            expect(reassignToProcedureMock).not.toHaveBeenCalled();
        });
    });
});
