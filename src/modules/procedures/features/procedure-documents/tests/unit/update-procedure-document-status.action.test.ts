import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const { canManageProcedureDocumentMock, updateProcedureDocumentStatusMock } =
    vi.hoisted(() => ({
        canManageProcedureDocumentMock: vi.fn(),
        updateProcedureDocumentStatusMock: vi.fn(),
    }));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageProcedureDocument: canManageProcedureDocumentMock,
    },
}));

vi.mock(
    "../../application/update-procedure-document-status/update-procedure-document-status",
    () => ({
        updateProcedureDocumentStatus: updateProcedureDocumentStatusMock,
    }),
);

import { updateProcedureDocumentStatusAction } from "../../application/update-procedure-document-status/update-procedure-document-status.action";

const procedureDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc1";

beforeEach(() => {
    vi.clearAllMocks();
    updateProcedureDocumentStatusMock.mockResolvedValue(success());
});

describe("updateProcedureDocumentStatusAction", () => {
    describe("failure", () => {
        it("rejects a malformed document id before authorizing", async () => {
            // Arrange
            const invalidDocumentId = "not-a-uuid";

            // Act
            const result = await updateProcedureDocumentStatusAction({
                procedureDocumentId: invalidDocumentId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureDocumentId"]],
            });
            expect(canManageProcedureDocumentMock).not.toHaveBeenCalled();
            expect(updateProcedureDocumentStatusMock).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without changing the status", async () => {
            // Arrange
            const authorizationFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
            canManageProcedureDocumentMock.mockResolvedValue(
                authorizationFailure,
            );

            // Act
            const result = await updateProcedureDocumentStatusAction({
                procedureDocumentId,
            });

            // Assert
            expect(result).toBe(authorizationFailure);
            expect(updateProcedureDocumentStatusMock).not.toHaveBeenCalled();
        });
    });
});
