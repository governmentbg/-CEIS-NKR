import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { getDownloadUrlMock, canManageDecisionMock } = vi.hoisted(() => ({
    getDownloadUrlMock: vi.fn(),
    canManageDecisionMock: vi.fn(),
}));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageConcessionaireSelectionDecision: canManageDecisionMock,
    },
}));

vi.mock(
    "../../application/get-concessionaire-selection-decision-document-download-url/get-concessionaire-selection-decision-document-download-url",
    () => ({
        getConcessionaireSelectionDecisionDocumentDownloadUrl:
            getDownloadUrlMock,
    }),
);

import { getConcessionaireSelectionDecisionDocumentDownloadUrlAction } from "../../application/get-concessionaire-selection-decision-document-download-url/get-concessionaire-selection-decision-document-download-url.action";

const documentId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    getDownloadUrlMock.mockResolvedValue(
        success({ url: "https://storage.example.test/d.pdf" }),
    );
});

describe("getConcessionaireSelectionDecisionDocumentDownloadUrlAction", () => {
    describe("success", () => {
        it("returns the download URL and authorizes the caller through the decision it belongs to", async () => {
            // Arrange
            const decision = { id: createUuid() };

            // Act
            const result =
                await getConcessionaireSelectionDecisionDocumentDownloadUrlAction(
                    {
                        concessionaireSelectionDecisionDocumentId: documentId,
                    },
                );

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                url: "https://storage.example.test/d.pdf",
            });
            const [useCaseInput] = getDownloadUrlMock.mock.calls[0];
            expect(useCaseInput.concessionaireSelectionDecisionDocumentId).toBe(
                documentId,
            );
            await useCaseInput.authorizeManagement(decision);
            expect(canManageDecisionMock).toHaveBeenCalledWith(decision);
        });
    });

    describe("failure", () => {
        it("returns the validation failure without resolving the document when the id is invalid", async () => {
            // Act
            const result =
                await getConcessionaireSelectionDecisionDocumentDownloadUrlAction(
                    {
                        concessionaireSelectionDecisionDocumentId: "not-a-uuid",
                    },
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(getDownloadUrlMock).not.toHaveBeenCalled();
        });
    });
});
