import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../procedure", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../../procedure")>()),
    getProcedure: vi.fn(),
}));

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { getProcedure } from "../../../procedure";
import { updateTerminationDecisionApprovalActDataUseCase } from "../../application/update-termination-decision-approval-act-data/update-termination-decision-approval-act-data";

const getProcedureMock = vi.mocked(getProcedure);

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const terminationDecision = { procedureId } as never;
const input = {} as never;

beforeEach(() => {
    vi.clearAllMocks();
});

describe("updateTerminationDecisionApprovalActDataUseCase", () => {
    describe("failure", () => {
        it("responds not found when the procedure of the termination decision does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result =
                await updateTerminationDecisionApprovalActDataUseCase(
                    terminationDecision,
                    input,
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(getProcedureMock).toHaveBeenCalledWith(procedureId);
        });

        it("returns the failure when the procedure can no longer be terminated", async () => {
            // Arrange
            const notTerminable = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            getProcedureMock.mockResolvedValue({
                ensureTerminable: () => notTerminable,
            } as never);

            // Act
            const result =
                await updateTerminationDecisionApprovalActDataUseCase(
                    terminationDecision,
                    input,
                );

            // Assert
            expect(result).toBe(notTerminable);
        });
    });
});
