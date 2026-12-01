import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const {
    canManageProcedureDocumentMock,
    updateProcedureDocumentDescriptionMock,
} = vi.hoisted(() => ({
    canManageProcedureDocumentMock: vi.fn(),
    updateProcedureDocumentDescriptionMock: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageProcedureDocument: canManageProcedureDocumentMock,
    },
}));

vi.mock(
    "../../application/update-procedure-document-description/update-procedure-document-description",
    () => ({
        updateProcedureDocumentDescription:
            updateProcedureDocumentDescriptionMock,
    }),
);

import { updateProcedureDocumentDescriptionAction } from "../../application/update-procedure-document-description/update-procedure-document-description.action";

const procedureDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc1";
const description = "Заповед за откриване на процедурата";

beforeEach(() => {
    vi.clearAllMocks();
    updateProcedureDocumentDescriptionMock.mockResolvedValue(success());
});

describe("updateProcedureDocumentDescriptionAction", () => {
    describe("failure", () => {
        it("rejects a blank description before authorizing", async () => {
            // Arrange
            const blankDescription = "   ";

            // Act
            const result = await updateProcedureDocumentDescriptionAction({
                procedureDocumentId,
                description: blankDescription,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(canManageProcedureDocumentMock).not.toHaveBeenCalled();
            expect(
                updateProcedureDocumentDescriptionMock,
            ).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without changing the description", async () => {
            // Arrange
            const authorizationFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
            canManageProcedureDocumentMock.mockResolvedValue(
                authorizationFailure,
            );

            // Act
            const result = await updateProcedureDocumentDescriptionAction({
                procedureDocumentId,
                description,
            });

            // Assert
            expect(result).toBe(authorizationFailure);
            expect(
                updateProcedureDocumentDescriptionMock,
            ).not.toHaveBeenCalled();
        });
    });
});
