import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const { loadPublicationForActionMock, canManageProcedureMock } = vi.hoisted(
    () => ({
        loadPublicationForActionMock: vi.fn(),
        canManageProcedureMock: vi.fn(),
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

const { validateProcedurePublicationDraftAction } = await import(
    "../../application/validate-procedure-publication-draft/validate-procedure-publication-draft.action"
);

const procedurePublicationId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
});

describe("validateProcedurePublicationDraftAction", () => {
    describe("failure", () => {
        it("rejects a malformed publication id before loading the publication", async () => {
            // Act
            const result = await validateProcedurePublicationDraftAction({
                procedurePublicationId: "not-a-uuid",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedurePublicationId"]],
            });
            expect(loadPublicationForActionMock).not.toHaveBeenCalled();
        });

        it("reports a publication that does not exist", async () => {
            // Arrange
            loadPublicationForActionMock.mockResolvedValue(null);

            // Act
            const result = await validateProcedurePublicationDraftAction({
                procedurePublicationId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageProcedureMock).not.toHaveBeenCalled();
        });
    });
});
