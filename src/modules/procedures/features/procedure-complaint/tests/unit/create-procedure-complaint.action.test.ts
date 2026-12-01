import { beforeEach, describe, expect, it, vi } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const {
    createProcedureComplaintUseCaseMock,
    getProcedureMock,
    canManageProcedureMock,
} = vi.hoisted(() => ({
    createProcedureComplaintUseCaseMock: vi.fn(),
    getProcedureMock: vi.fn(),
    canManageProcedureMock: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageProcedure: canManageProcedureMock,
    },
}));

vi.mock("../../../procedure", () => ({
    getProcedure: getProcedureMock,
}));

vi.mock(
    "../../application/create-procedure-complaint/create-procedure-complaint",
    () => ({
        createProcedureComplaintUseCase: createProcedureComplaintUseCaseMock,
    }),
);

import { createProcedureComplaintAction } from "../../application/create-procedure-complaint/create-procedure-complaint.action";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("createProcedureComplaintAction", () => {
    describe("failure", () => {
        it("rejects a malformed procedure id before loading the procedure", async () => {
            // Arrange
            const malformedId = "not-a-uuid";

            // Act
            const result = await createProcedureComplaintAction({
                procedureId: malformedId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureId"]],
            });
            expect(getProcedureMock).not.toHaveBeenCalled();
            expect(createProcedureComplaintUseCaseMock).not.toHaveBeenCalled();
        });
    });
});
