import { beforeEach, describe, expect, it, vi } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const { createProcedureDocumentMock, getProcedureMock } = vi.hoisted(() => ({
    createProcedureDocumentMock: vi.fn(),
    getProcedureMock: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        validateForAttach: vi.fn(),
    },
}));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageProcedure: vi.fn(),
    },
}));

vi.mock("../../../procedure", () => ({
    getProcedure: getProcedureMock,
}));

vi.mock(
    "../../application/create-procedure-document/create-procedure-document",
    () => ({
        createProcedureDocument: createProcedureDocumentMock,
    }),
);

import { createProcedureDocumentAction } from "../../application/create-procedure-document/create-procedure-document.action";
import { ProcedureDocumentType } from "../../domain/procedure-document-type";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const documentId = "019ee082-1de6-7000-a92b-01af505a2bc2";

const createInput = {
    procedureId,
    documentId,
    type: Object.values(ProcedureDocumentType)[0],
    description: "Заповед за откриване на процедурата",
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("createProcedureDocumentAction", () => {
    describe("failure", () => {
        it("rejects a malformed procedure id before loading the procedure", async () => {
            // Arrange
            const invalidProcedureId = "not-a-uuid";

            // Act
            const result = await createProcedureDocumentAction({
                ...createInput,
                procedureId: invalidProcedureId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureId"]],
            });
            expect(getProcedureMock).not.toHaveBeenCalled();
            expect(createProcedureDocumentMock).not.toHaveBeenCalled();
        });

        it("reports not found when the procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await createProcedureDocumentAction(createInput);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(createProcedureDocumentMock).not.toHaveBeenCalled();
        });
    });
});
