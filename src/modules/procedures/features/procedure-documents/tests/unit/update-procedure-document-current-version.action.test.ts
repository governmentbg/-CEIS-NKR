import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const {
    canManageProcedureDocumentMock,
    updateProcedureDocumentCurrentVersionMock,
    validateForAttachMock,
} = vi.hoisted(() => ({
    canManageProcedureDocumentMock: vi.fn(),
    updateProcedureDocumentCurrentVersionMock: vi.fn(),
    validateForAttachMock: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        validateForAttach: validateForAttachMock,
    },
}));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageProcedureDocument: canManageProcedureDocumentMock,
    },
}));

vi.mock(
    "../../application/update-procedure-document-current-version/update-procedure-document-current-version",
    () => ({
        updateProcedureDocumentCurrentVersion:
            updateProcedureDocumentCurrentVersionMock,
    }),
);

import { updateProcedureDocumentCurrentVersionAction } from "../../application/update-procedure-document-current-version/update-procedure-document-current-version.action";

const procedureDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc1";
const documentId = "019ee082-1de6-7000-a92b-01af505a2bc2";
const procedure = {
    id: "019ee082-1de6-7000-a92b-01af505a2bb6",
    concedentOrganizationId: "org",
};
const procedureDocument = { id: procedureDocumentId };

beforeEach(() => {
    vi.clearAllMocks();
    canManageProcedureDocumentMock.mockResolvedValue(
        success({ procedureDocument, procedure }),
    );
    validateForAttachMock.mockResolvedValue(success());
    updateProcedureDocumentCurrentVersionMock.mockResolvedValue(success());
});

describe("updateProcedureDocumentCurrentVersionAction", () => {
    describe("failure", () => {
        it("rejects a malformed version document id before authorizing", async () => {
            // Arrange
            const invalidDocumentId = "not-a-uuid";

            // Act
            const result = await updateProcedureDocumentCurrentVersionAction({
                procedureDocumentId,
                documentId: invalidDocumentId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["documentId"]],
            });
            expect(canManageProcedureDocumentMock).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without changing the current version", async () => {
            // Arrange
            const authorizationFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
            canManageProcedureDocumentMock.mockResolvedValue(
                authorizationFailure,
            );

            // Act
            const result = await updateProcedureDocumentCurrentVersionAction({
                procedureDocumentId,
                documentId,
            });

            // Assert
            expect(result).toBe(authorizationFailure);
            expect(validateForAttachMock).not.toHaveBeenCalled();
            expect(
                updateProcedureDocumentCurrentVersionMock,
            ).not.toHaveBeenCalled();
        });

        it("returns the attachment failure when the uploaded file cannot be attached", async () => {
            // Arrange
            const attachFailure = failure({
                kind: failureKind.validation,
                messageKeyword: str.procedures.errors.notFound,
            });
            validateForAttachMock.mockResolvedValue(attachFailure);

            // Act
            const result = await updateProcedureDocumentCurrentVersionAction({
                procedureDocumentId,
                documentId,
            });

            // Assert
            expect(result).toBe(attachFailure);
            expect(validateForAttachMock).toHaveBeenCalledWith({
                documentId,
                scopeId: procedure.id,
            });
            expect(
                updateProcedureDocumentCurrentVersionMock,
            ).not.toHaveBeenCalled();
        });
    });
});
