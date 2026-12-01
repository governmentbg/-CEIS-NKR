import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const { loadPublicationForActionMock, canManageProcedureMock, saveDraftMock } =
    vi.hoisted(() => ({
        loadPublicationForActionMock: vi.fn(),
        canManageProcedureMock: vi.fn(),
        saveDraftMock: vi.fn(),
    }));

vi.mock("../../application/load-publication-for-action", () => ({
    loadPublicationForAction: loadPublicationForActionMock,
}));
vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageProcedure: canManageProcedureMock,
    },
}));
vi.mock("@/building-blocks/publication-forms-shared", () => ({
    publicationFormService: { saveDraft: saveDraftMock },
}));

const { saveProcedurePublicationDraftAction } = await import(
    "../../application/save-procedure-publication-draft/save-procedure-publication-draft.action"
);

const procedurePublicationId = createUuid();
const validInput = {
    procedurePublicationId,
    answers: {
        formKey: "ted:cn-19",
        providerVersion: "1.14.0",
        values: { "BT-21-Procedure#0": "Concession" },
        repeatableInstances: {},
    },
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("saveProcedurePublicationDraftAction", () => {
    describe("failure", () => {
        it("rejects a malformed publication id before loading the publication", async () => {
            // Arrange
            const input = {
                ...validInput,
                procedurePublicationId: "not-a-uuid",
            };

            // Act
            const result = await saveProcedurePublicationDraftAction(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedurePublicationId"]],
            });
            expect(loadPublicationForActionMock).not.toHaveBeenCalled();
            expect(saveDraftMock).not.toHaveBeenCalled();
        });

        it("reports a publication that does not exist", async () => {
            // Arrange
            loadPublicationForActionMock.mockResolvedValue(null);

            // Act
            const result =
                await saveProcedurePublicationDraftAction(validInput);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageProcedureMock).not.toHaveBeenCalled();
            expect(saveDraftMock).not.toHaveBeenCalled();
        });
    });
});
