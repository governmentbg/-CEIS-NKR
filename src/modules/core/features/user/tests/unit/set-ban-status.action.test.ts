import { beforeEach, describe, expect, it, vi } from "vitest";

import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { setBanStatusUseCase } from "../../application/set-ban-status/set-ban-status";
import { setBanStatusAction } from "../../application/set-ban-status/set-ban-status.action";

const mocks = vi.hoisted(() => ({
    revalidatePath: vi.fn(),
}));

vi.mock("next/cache", () => ({
    revalidatePath: mocks.revalidatePath,
}));

vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal()),
        authorizationService: {
            getRequiredCurrentUserContext: vi.fn(),
            requirePermissions: vi.fn(),
        },
    }),
);

vi.mock("../../application/set-ban-status/set-ban-status", () => ({
    setBanStatusUseCase: vi.fn(),
}));

const userId = "11111111-1111-7111-8111-111111111111";
const currentUserId = "22222222-2222-7222-8222-222222222222";

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(authorizationService.requirePermissions).mockResolvedValue(
        undefined as never,
    );
    vi.mocked(
        authorizationService.getRequiredCurrentUserContext,
    ).mockResolvedValue({
        id: currentUserId,
    } as never);
    vi.mocked(setBanStatusUseCase).mockResolvedValue(success());
});

describe("setBanStatusAction", () => {
    describe("success", () => {
        it("checks the ban permission and bans the user as the current user", async () => {
            // Arrange
            const isBanned = true;

            // Act
            const result = await setBanStatusAction(userId, isBanned);

            // Assert
            expectSuccessResult(result);
            expect(
                authorizationService.requirePermissions,
            ).toHaveBeenCalledWith({
                permissions: {
                    user: [authorizationPermissions.user.ban],
                },
            });
            expect(setBanStatusUseCase).toHaveBeenCalledWith({
                userId,
                isBanned,
                currentUserId,
            });
            expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin/users");
        });
    });

    describe("failure", () => {
        it("rejects an invalid user id before checking permissions", async () => {
            // Arrange
            const invalidUserId = "not-a-uuid";
            const isBanned = false;

            // Act
            const result = await setBanStatusAction(invalidUserId, isBanned);

            // Assert
            expectFailureResult(result);
            expect(
                authorizationService.requirePermissions,
            ).not.toHaveBeenCalled();
            expect(setBanStatusUseCase).not.toHaveBeenCalled();
            expect(mocks.revalidatePath).not.toHaveBeenCalled();
        });

        it("returns the failure of the use case without revalidating the page", async () => {
            // Arrange
            const useCaseFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: "userNotFound",
            });
            vi.mocked(setBanStatusUseCase).mockResolvedValue(useCaseFailure);
            const isBanned = true;

            // Act
            const result = await setBanStatusAction(userId, isBanned);

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(mocks.revalidatePath).not.toHaveBeenCalled();
        });
    });
});
