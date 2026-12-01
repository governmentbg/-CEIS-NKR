import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const {
    revalidatePathMock,
    canManageProcedureMock,
    getProcedureMock,
    createProcedureCorrigendumMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    canManageProcedureMock: vi.fn(),
    getProcedureMock: vi.fn(),
    createProcedureCorrigendumMock: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageProcedure: canManageProcedureMock,
    },
}));

vi.mock("../../../procedure", () => ({ getProcedure: getProcedureMock }));

vi.mock(
    "../../application/create-procedure-corrigendum/create-procedure-corrigendum",
    () => ({ createProcedureCorrigendum: createProcedureCorrigendumMock }),
);

const { createProcedureCorrigendumAction } = await import(
    "../../application/create-procedure-corrigendum/create-procedure-corrigendum.action"
);

beforeEach(() => {
    vi.clearAllMocks();
});

describe("createProcedureCorrigendumAction", () => {
    describe("failure", () => {
        it("rejects a malformed procedure id before loading the procedure", async () => {
            // Arrange
            const procedureId = "not-a-uuid";

            // Act
            const result = await createProcedureCorrigendumAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureId"]],
            });
            expect(getProcedureMock).not.toHaveBeenCalled();
            expect(createProcedureCorrigendumMock).not.toHaveBeenCalled();
        });

        it("reports a procedure that does not exist", async () => {
            // Arrange
            const procedureId = createUuid();
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await createProcedureCorrigendumAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(getProcedureMock).toHaveBeenCalledWith(procedureId);
            expect(canManageProcedureMock).not.toHaveBeenCalled();
            expect(createProcedureCorrigendumMock).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
