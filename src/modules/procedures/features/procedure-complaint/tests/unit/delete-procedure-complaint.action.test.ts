import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const {
    canManageComplaintMock,
    deleteProcedureComplaintUseCaseMock,
    revalidatePathMock,
} = vi.hoisted(() => ({
    canManageComplaintMock: vi.fn(),
    deleteProcedureComplaintUseCaseMock: vi.fn(),
    revalidatePathMock: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageComplaint: canManageComplaintMock,
    },
}));

vi.mock(
    "../../application/delete-procedure-complaint/delete-procedure-complaint",
    () => ({
        deleteProcedureComplaintUseCase: deleteProcedureComplaintUseCaseMock,
    }),
);

import { deleteProcedureComplaintAction } from "../../application/delete-procedure-complaint/delete-procedure-complaint.action";

const procedureComplaintId = "019ee082-1de6-7000-a92b-01af505a2bc1";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("deleteProcedureComplaintAction", () => {
    describe("failure", () => {
        it("rejects a malformed complaint id before authorizing", async () => {
            // Arrange
            const malformedId = "not-a-uuid";

            // Act
            const result = await deleteProcedureComplaintAction({
                procedureComplaintId: malformedId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(canManageComplaintMock).not.toHaveBeenCalled();
            expect(deleteProcedureComplaintUseCaseMock).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without deleting the complaint", async () => {
            // Arrange
            const authorizationFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
            canManageComplaintMock.mockResolvedValue(authorizationFailure);

            // Act
            const result = await deleteProcedureComplaintAction({
                procedureComplaintId,
            });

            // Assert
            expect(result).toBe(authorizationFailure);
            expect(canManageComplaintMock).toHaveBeenCalledWith(
                procedureComplaintId,
            );
            expect(deleteProcedureComplaintUseCaseMock).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
