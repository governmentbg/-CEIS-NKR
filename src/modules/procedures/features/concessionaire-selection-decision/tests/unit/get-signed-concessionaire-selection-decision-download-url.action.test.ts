import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { findByIdMock, canManageDecisionMock, downloadUseCaseMock } = vi.hoisted(
    () => ({
        findByIdMock: vi.fn(),
        canManageDecisionMock: vi.fn(),
        downloadUseCaseMock: vi.fn(),
    }),
);

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageConcessionaireSelectionDecision: canManageDecisionMock,
    },
}));

vi.mock(
    "../../infrastructure/concessionaire-selection-decision-repository",
    () => ({
        concessionaireSelectionDecisionRepository: {
            findById: findByIdMock,
        },
    }),
);

vi.mock(
    "../../application/get-signed-concessionaire-selection-decision-download-url/get-signed-concessionaire-selection-decision-download-url",
    () => ({
        getSignedConcessionaireSelectionDecisionDownloadUrlUseCase:
            downloadUseCaseMock,
    }),
);

import { getSignedConcessionaireSelectionDecisionDownloadUrlAction } from "../../application/get-signed-concessionaire-selection-decision-download-url/get-signed-concessionaire-selection-decision-download-url.action";

const decisionId = createUuid();
const decision = { id: decisionId };

beforeEach(() => {
    vi.clearAllMocks();
    findByIdMock.mockResolvedValue(decision);
    downloadUseCaseMock.mockResolvedValue(
        success({ url: "https://storage.example.test/signed.pdf" }),
    );
});

describe("getSignedConcessionaireSelectionDecisionDownloadUrlAction", () => {
    describe("success", () => {
        it("authorizes the caller for the decision and returns the download URL of its signed document", async () => {
            // Act
            const result =
                await getSignedConcessionaireSelectionDecisionDownloadUrlAction(
                    {
                        concessionaireSelectionDecisionId: decisionId,
                    },
                );

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                url: "https://storage.example.test/signed.pdf",
            });
            expect(canManageDecisionMock).toHaveBeenCalledWith(decision);
            expect(downloadUseCaseMock).toHaveBeenCalledWith(decision);
        });
    });

    describe("failure", () => {
        it("returns the validation failure without loading the decision when the id is invalid", async () => {
            // Act
            const result =
                await getSignedConcessionaireSelectionDecisionDownloadUrlAction(
                    {
                        concessionaireSelectionDecisionId: "not-a-uuid",
                    },
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(findByIdMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure without authorizing when the decision does not exist", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            const result =
                await getSignedConcessionaireSelectionDecisionDownloadUrlAction(
                    {
                        concessionaireSelectionDecisionId: decisionId,
                    },
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageDecisionMock).not.toHaveBeenCalled();
        });
    });
});
