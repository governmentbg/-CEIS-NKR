import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const {
    loadPublicationForActionMock,
    canManageProcedurePublicationMock,
    withdrawProcedurePublicationMock,
} = vi.hoisted(() => ({
    loadPublicationForActionMock: vi.fn(),
    canManageProcedurePublicationMock: vi.fn(),
    withdrawProcedurePublicationMock: vi.fn(),
}));

vi.mock("../../application/load-publication-for-action", () => ({
    loadPublicationForAction: loadPublicationForActionMock,
}));
vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageProcedurePublication: canManageProcedurePublicationMock,
    },
}));
vi.mock(
    "../../application/withdraw-procedure-publication/withdraw-procedure-publication",
    () => ({ withdrawProcedurePublication: withdrawProcedurePublicationMock }),
);

const { withdrawProcedurePublicationAction } = await import(
    "../../application/withdraw-procedure-publication/withdraw-procedure-publication.action"
);

const procedurePublicationId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
});

describe("withdrawProcedurePublicationAction", () => {
    describe("failure", () => {
        it("rejects a malformed publication id before authorizing the caller", async () => {
            // Act
            const result = await withdrawProcedurePublicationAction({
                procedurePublicationId: "not-a-uuid",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedurePublicationId"]],
            });
            expect(canManageProcedurePublicationMock).not.toHaveBeenCalled();
            expect(loadPublicationForActionMock).not.toHaveBeenCalled();
            expect(withdrawProcedurePublicationMock).not.toHaveBeenCalled();
        });

        it("reports a publication that does not exist", async () => {
            // Arrange
            loadPublicationForActionMock.mockResolvedValue(null);

            // Act
            const result = await withdrawProcedurePublicationAction({
                procedurePublicationId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageProcedurePublicationMock).toHaveBeenCalledWith(
                procedurePublicationId,
            );
            expect(withdrawProcedurePublicationMock).not.toHaveBeenCalled();
        });
    });
});
