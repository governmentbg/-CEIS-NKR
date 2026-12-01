import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: {
        canManageConcessionExecutionInfo: vi.fn(),
    },
}));
vi.mock(
    "../../application/delete-concession-execution-info/delete-concession-execution-info",
    () => ({ deleteConcessionExecutionInfo: vi.fn() }),
);

import { revalidatePath } from "next/cache";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { deleteConcessionExecutionInfo } from "../../application/delete-concession-execution-info/delete-concession-execution-info";
import { deleteConcessionExecutionInfoAction } from "../../application/delete-concession-execution-info/delete-concession-execution-info.action";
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
const deleteMock = vi.mocked(deleteConcessionExecutionInfo);

const input = { executionInfoId: fixtureExecutionInfoId };

beforeEach(() => {
    vi.clearAllMocks();
});

describe("deleteConcessionExecutionInfoAction", () => {
    describe("success", () => {
        it("deletes an authorized unpublished report and revalidates the concession layout", async () => {
            // Arrange
            const executionInfo = buildExecutionInfo();
            const concession = buildConcession();
            canManageMock.mockResolvedValue(
                success({ executionInfo, concession }) as never,
            );
            deleteMock.mockResolvedValue(success());

            // Act
            const result = await deleteConcessionExecutionInfoAction(input);

            // Assert
            expectSuccessResult(result);
            expect(canManageMock).toHaveBeenCalledWith({
                executionInfoId: fixtureExecutionInfoId,
            });
            expect(deleteMock).toHaveBeenCalledWith(executionInfo);
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${fixtureConcedentOrganizationId}/concessions/${fixtureConcessionId}`,
                "layout",
            );
        });
    });

    describe("failure", () => {
        it("rejects an execution info id that is not a uuid without checking authorization", async () => {
            // Arrange
            const invalidInput = { executionInfoId: "not-a-uuid" };

            // Act
            const result =
                await deleteConcessionExecutionInfoAction(invalidInput);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["executionInfoId"]],
            });
            expect(canManageMock).not.toHaveBeenCalled();
            expect(deleteMock).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without deleting the report", async () => {
            // Arrange
            const authorizationFailure = failure({
                kind: failureKind.state,
                messageKeyword: "forbidden",
            });
            canManageMock.mockResolvedValue(authorizationFailure as never);

            // Act
            const result = await deleteConcessionExecutionInfoAction(input);

            // Assert
            expect(result).toBe(authorizationFailure);
            expect(deleteMock).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating", async () => {
            // Arrange
            const useCaseFailure = failure({
                kind: failureKind.state,
                messageKeyword: "alreadyPublished",
            });
            canManageMock.mockResolvedValue(
                success({
                    executionInfo: buildExecutionInfo(),
                    concession: buildConcession(),
                }) as never,
            );
            deleteMock.mockResolvedValue(useCaseFailure);

            // Act
            const result = await deleteConcessionExecutionInfoAction(input);

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
