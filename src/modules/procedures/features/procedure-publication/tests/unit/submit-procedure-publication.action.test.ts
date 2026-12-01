import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const {
    revalidatePathMock,
    loadPublicationForActionMock,
    canManageProcedureMock,
    getRequiredCurrentUserContextMock,
    submitProcedurePublicationMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    loadPublicationForActionMock: vi.fn(),
    canManageProcedureMock: vi.fn(),
    getRequiredCurrentUserContextMock: vi.fn(),
    submitProcedurePublicationMock: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));
vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal()),
        authorizationService: {
            getRequiredCurrentUserContext: getRequiredCurrentUserContextMock,
        },
    }),
);
vi.mock("../../application/load-publication-for-action", () => ({
    loadPublicationForAction: loadPublicationForActionMock,
}));
vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageProcedure: canManageProcedureMock,
    },
}));
vi.mock(
    "../../application/submit-procedure-publication/submit-procedure-publication",
    () => ({ submitProcedurePublication: submitProcedurePublicationMock }),
);

const { submitProcedurePublicationAction } = await import(
    "../../application/submit-procedure-publication/submit-procedure-publication.action"
);

const procedurePublicationId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    getRequiredCurrentUserContextMock.mockResolvedValue({
        email: "author@example.com",
    });
});

describe("submitProcedurePublicationAction", () => {
    describe("failure", () => {
        it("rejects a malformed publication id before loading the publication", async () => {
            // Act
            const result = await submitProcedurePublicationAction({
                procedurePublicationId: "not-a-uuid",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedurePublicationId"]],
            });
            expect(loadPublicationForActionMock).not.toHaveBeenCalled();
            expect(submitProcedurePublicationMock).not.toHaveBeenCalled();
        });

        it("reports a publication that does not exist", async () => {
            // Arrange
            loadPublicationForActionMock.mockResolvedValue(null);

            // Act
            const result = await submitProcedurePublicationAction({
                procedurePublicationId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageProcedureMock).not.toHaveBeenCalled();
            expect(submitProcedurePublicationMock).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
