import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/authorization")
        >()),
        authorizationService: { getRequiredCurrentUserContext: vi.fn() },
    }),
);
vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: {
        canManageConcessionExecutionInfo: vi.fn(),
    },
}));
vi.mock(
    "../../application/publish-concession-execution-info/publish-concession-execution-info",
    () => ({ publishConcessionExecutionInfo: vi.fn() }),
);

import { revalidatePath } from "next/cache";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { publishConcessionExecutionInfo } from "../../application/publish-concession-execution-info/publish-concession-execution-info";
import { publishConcessionExecutionInfoAction } from "../../application/publish-concession-execution-info/publish-concession-execution-info.action";
import {
    buildConcession,
    buildExecutionInfo,
    fixtureConcedentOrganizationId,
    fixtureConcessionId,
    fixtureExecutionInfoId,
} from "./concession-execution-info-fixtures";

const revalidatePathMock = vi.mocked(revalidatePath);
const canManageMock = vi.mocked(
    concessionAuthorizationService.canManageConcessionExecutionInfo,
);
const currentUserMock = vi.mocked(
    authorizationService.getRequiredCurrentUserContext,
);
const publishMock = vi.mocked(publishConcessionExecutionInfo);

const noticeAuthorEmail = "officer@example.bg";
const input = { executionInfoId: fixtureExecutionInfoId };

beforeEach(() => {
    vi.clearAllMocks();
    currentUserMock.mockResolvedValue({ email: noticeAuthorEmail } as never);
});

describe("publishConcessionExecutionInfoAction", () => {
    describe("success", () => {
        it("submits the report under the current officer and revalidates the concession layout", async () => {
            // Arrange
            const executionInfo = buildExecutionInfo();
            const concession = buildConcession();
            canManageMock.mockResolvedValue(
                success({ executionInfo, concession }) as never,
            );
            publishMock.mockResolvedValue(success({ outcome: "submitted" }));

            // Act
            const result = await publishConcessionExecutionInfoAction(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ outcome: "submitted" });
            expect(publishMock).toHaveBeenCalledWith({
                executionInfo,
                concession,
                noticeAuthorEmail,
            });
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${fixtureConcedentOrganizationId}/concessions/${fixtureConcessionId}`,
                "layout",
            );
        });

        it("returns a validation report without revalidating when the provider rejects the answers", async () => {
            // Arrange
            canManageMock.mockResolvedValue(
                success({
                    executionInfo: buildExecutionInfo(),
                    concession: buildConcession(),
                }) as never,
            );
            const validationReport = {
                passed: false,
                issues: [],
                checkedAt: "2026-10-14T10:00:00.000Z",
            };
            const outcome = success({
                outcome: "validationFailed" as const,
                validationReport,
            });
            publishMock.mockResolvedValue(outcome);

            // Act
            const result = await publishConcessionExecutionInfoAction(input);

            // Assert
            expect(result).toBe(outcome);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("rejects an execution info id that is not a uuid without checking authorization", async () => {
            // Arrange
            const invalidInput = { executionInfoId: "not-a-uuid" };

            // Act
            const result =
                await publishConcessionExecutionInfoAction(invalidInput);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["executionInfoId"]],
            });
            expect(canManageMock).not.toHaveBeenCalled();
            expect(publishMock).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without publishing", async () => {
            // Arrange
            const authorizationFailure = failure({
                kind: failureKind.state,
                messageKeyword: "forbidden",
            });
            canManageMock.mockResolvedValue(authorizationFailure as never);

            // Act
            const result = await publishConcessionExecutionInfoAction(input);

            // Assert
            expect(result).toBe(authorizationFailure);
            expect(publishMock).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating", async () => {
            // Arrange
            canManageMock.mockResolvedValue(
                success({
                    executionInfo: buildExecutionInfo(),
                    concession: buildConcession(),
                }) as never,
            );
            const useCaseFailure = failure({
                kind: failureKind.state,
                messageKeyword: "alreadyPublished",
            });
            publishMock.mockResolvedValue(useCaseFailure);

            // Act
            const result = await publishConcessionExecutionInfoAction(input);

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
