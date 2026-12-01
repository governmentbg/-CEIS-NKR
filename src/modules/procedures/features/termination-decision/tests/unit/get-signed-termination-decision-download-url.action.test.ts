import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: { canManageTerminationDecision: vi.fn() },
}));
vi.mock("../../infrastructure/termination-decision-repository", () => ({
    terminationDecisionRepository: { findById: vi.fn() },
}));
vi.mock(
    "../../application/get-signed-termination-decision-download-url/get-signed-termination-decision-download-url",
    () => ({ getSignedTerminationDecisionDownloadUrlUseCase: vi.fn() }),
);

import { str } from "@/building-blocks/application/localization";
import { failureKind, success } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import {
    type GetSignedTerminationDecisionDownloadUrlResult,
    getSignedTerminationDecisionDownloadUrlUseCase,
} from "../../application/get-signed-termination-decision-download-url/get-signed-termination-decision-download-url";
import { getSignedTerminationDecisionDownloadUrlAction } from "../../application/get-signed-termination-decision-download-url/get-signed-termination-decision-download-url.action";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

const findDecisionMock = vi.mocked(terminationDecisionRepository.findById);
const canManageDecisionMock = vi.mocked(
    procedureAuthorizationService.canManageTerminationDecision,
);
const signedUrlUseCaseMock = vi.mocked(
    getSignedTerminationDecisionDownloadUrlUseCase,
);

const terminationDecisionId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6d";
const terminationDecision = { id: terminationDecisionId } as never;

beforeEach(() => {
    vi.clearAllMocks();
    findDecisionMock.mockResolvedValue(terminationDecision);
});

describe("getSignedTerminationDecisionDownloadUrlAction", () => {
    describe("success", () => {
        it("answers with the signed decision download url of an authorized termination decision", async () => {
            // Arrange
            const signedUrl: GetSignedTerminationDecisionDownloadUrlResult = {
                url: "https://storage.example.test/signed.pdf",
            };
            const useCaseResult = success(signedUrl);
            signedUrlUseCaseMock.mockResolvedValue(useCaseResult);

            // Act
            const result = await getSignedTerminationDecisionDownloadUrlAction({
                terminationDecisionId,
            });

            // Assert
            expect(canManageDecisionMock).toHaveBeenCalledWith(
                terminationDecision,
            );
            expect(signedUrlUseCaseMock).toHaveBeenCalledWith(
                terminationDecision,
            );
            expect(result).toBe(useCaseResult);
        });
    });

    describe("failure", () => {
        it("rejects a termination decision id that is not a uuid without loading anything", async () => {
            // Act
            const result = await getSignedTerminationDecisionDownloadUrlAction({
                terminationDecisionId: "not-a-uuid",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["terminationDecisionId"]],
            });
            expect(findDecisionMock).not.toHaveBeenCalled();
        });

        it("responds not found when the termination decision does not exist", async () => {
            // Arrange
            findDecisionMock.mockResolvedValue(null);

            // Act
            const result = await getSignedTerminationDecisionDownloadUrlAction({
                terminationDecisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.terminationDecisionNotFound,
            );
            expect(signedUrlUseCaseMock).not.toHaveBeenCalled();
        });
    });
});
