import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const {
    revalidatePathMock,
    canManageProcedurePublicationMock,
    loadPublicationForActionMock,
    confirmProcedureGazettePublicationMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    canManageProcedurePublicationMock: vi.fn(),
    loadPublicationForActionMock: vi.fn(),
    confirmProcedureGazettePublicationMock: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageProcedurePublication: canManageProcedurePublicationMock,
    },
}));

vi.mock("../../application/load-publication-for-action", () => ({
    loadPublicationForAction: loadPublicationForActionMock,
}));

vi.mock(
    "../../application/confirm-procedure-gazette-publication/confirm-procedure-gazette-publication",
    () => ({
        confirmProcedureGazettePublication:
            confirmProcedureGazettePublicationMock,
    }),
);

const { confirmProcedureGazettePublicationAction } = await import(
    "../../application/confirm-procedure-gazette-publication/confirm-procedure-gazette-publication.action"
);

const stateGazetteIssueNumber = "бр. 62 от 2026 г.";
const stateGazetteIssueDate = new Date(Date.UTC(2026, 6, 10));

beforeEach(() => {
    vi.clearAllMocks();
});

describe("confirmProcedureGazettePublicationAction", () => {
    describe("failure", () => {
        it("rejects a malformed procedure publication id before authorizing", async () => {
            // Arrange
            const procedurePublicationId = "not-a-uuid";

            // Act
            const result = await confirmProcedureGazettePublicationAction({
                procedurePublicationId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedurePublicationId"]],
            });
            expect(canManageProcedurePublicationMock).not.toHaveBeenCalled();
            expect(
                confirmProcedureGazettePublicationMock,
            ).not.toHaveBeenCalled();
        });

        it("reports a publication that no longer resolves to a procedure", async () => {
            // Arrange
            const procedurePublicationId = createUuid();
            loadPublicationForActionMock.mockResolvedValue(null);

            // Act
            const result = await confirmProcedureGazettePublicationAction({
                procedurePublicationId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageProcedurePublicationMock).toHaveBeenCalledWith(
                procedurePublicationId,
            );
            expect(loadPublicationForActionMock).toHaveBeenCalledWith(
                procedurePublicationId,
            );
            expect(
                confirmProcedureGazettePublicationMock,
            ).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
