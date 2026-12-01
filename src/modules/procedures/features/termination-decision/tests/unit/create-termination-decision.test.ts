import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../infrastructure/termination-decision-repository", () => ({
    terminationDecisionRepository: { findByProcedureId: vi.fn() },
}));

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { createTerminationDecisionUseCase } from "../../application/create-termination-decision/create-termination-decision";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

const findByProcedureIdMock = vi.mocked(
    terminationDecisionRepository.findByProcedureId,
);

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const existingDecision = { id: "019ee082-2000-7000-a92b-02af505a2bb6" };

function procedureWith(ensureTerminable: Result, id = procedureId) {
    return {
        id,
        isAboveEuropeanThreshold: false,
        procedureType: "OPEN",
        ensureTerminable: () => ensureTerminable,
    } as never;
}

beforeEach(() => {
    vi.clearAllMocks();
    findByProcedureIdMock.mockResolvedValue(null as never);
});

describe("createTerminationDecisionUseCase", () => {
    describe("failure", () => {
        it("returns the failure when the procedure can no longer be terminated", async () => {
            // Arrange
            const notTerminable = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });

            // Act
            const result = await createTerminationDecisionUseCase(
                procedureWith(notTerminable),
            );

            // Assert
            expect(result).toBe(notTerminable);
            expect(findByProcedureIdMock).not.toHaveBeenCalled();
        });

        it("refuses a second termination decision for a procedure that already has one", async () => {
            // Arrange
            findByProcedureIdMock.mockResolvedValue(existingDecision as never);

            // Act
            const result = await createTerminationDecisionUseCase(
                procedureWith(success()),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.terminationDecisionAlreadyExists,
            );
            expect(findByProcedureIdMock).toHaveBeenCalledWith(procedureId);
        });

        it("returns the validation failure when the procedure id is not a uuid", async () => {
            // Arrange
            const invalidProcedureId = "not-a-uuid";

            // Act
            const result = await createTerminationDecisionUseCase(
                procedureWith(success(), invalidProcedureId),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureId"]],
            });
            expect(findByProcedureIdMock).toHaveBeenCalledWith(
                invalidProcedureId,
            );
        });
    });
});
