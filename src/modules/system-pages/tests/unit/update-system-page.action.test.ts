import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({
    revalidatePath: vi.fn(),
}));
vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/authorization")
        >()),
        authorizationService: {
            requirePermissions: vi.fn(),
        },
    }),
);
vi.mock(
    "@/modules/system-pages/application/update-system-page/update-system-page",
    () => ({
        updateSystemPageUseCase: vi.fn(),
    }),
);

import { revalidatePath } from "next/cache";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { updateSystemPageUseCase } from "../../application/update-system-page/update-system-page";
import { updateSystemPageAction } from "../../application/update-system-page/update-system-page.action";
import { systemPagePublicPathByType } from "../../domain/system-page-public-path";
import { SystemPageType } from "../../domain/system-page-type";

const revalidatePathMock = vi.mocked(revalidatePath);
const requirePermissionsMock = vi.mocked(
    authorizationService.requirePermissions,
);
const useCaseMock = vi.mocked(updateSystemPageUseCase);

const type = SystemPageType.About;
const htmlContent = "<p>About the registry</p>";
const requiredPermissions = {
    systemPages: [authorizationPermissions.systemPages.manageAll],
};

beforeEach(() => {
    vi.clearAllMocks();
    requirePermissionsMock.mockResolvedValue(undefined);
    useCaseMock.mockResolvedValue(success());
});

describe("updateSystemPageAction", () => {
    describe("success", () => {
        it("authorizes, passes the sanitized input to the use case, revalidates the affected pages and returns its result", async () => {
            // Arrange
            const input = {
                type,
                htmlContent: `  ${htmlContent}<script>alert(1)</script>  `,
            };
            const useCaseResult = success();
            useCaseMock.mockResolvedValue(useCaseResult);

            // Act
            const result = await updateSystemPageAction(input);

            // Assert
            expectSuccessResult(result);
            expect(result).toBe(useCaseResult);
            expect(requirePermissionsMock).toHaveBeenCalledWith({
                permissions: requiredPermissions,
            });
            expect(useCaseMock).toHaveBeenCalledWith({ type, htmlContent });
            expect(revalidatePathMock.mock.calls).toEqual([
                ["/admin/system-pages"],
                [`/admin/system-pages/${type}`],
                [systemPagePublicPathByType[type]],
            ]);
        });
    });

    describe("failure", () => {
        it("returns the validation failure for an unknown page type without updating", async () => {
            // Act
            const result = await updateSystemPageAction({
                type: "unknown" as SystemPageType,
                htmlContent,
            });

            // Assert
            expectFailureResult(result);
            expect(requirePermissionsMock).not.toHaveBeenCalled();
            expect(useCaseMock).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });

        it("rejects without updating when the caller lacks the manage permission", async () => {
            // Arrange
            const forbidden = new Error("forbidden");
            requirePermissionsMock.mockRejectedValue(forbidden);

            // Act
            const updating = updateSystemPageAction({ type, htmlContent });

            // Assert
            await expect(updating).rejects.toThrow(forbidden);
            expect(useCaseMock).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating any page", async () => {
            // Arrange
            const useCaseFailure = failure({
                kind: failureKind.validation,
                messageKeyword: "required",
                issues: [],
            });
            useCaseMock.mockResolvedValue(useCaseFailure);

            // Act
            const result = await updateSystemPageAction({ type, htmlContent });

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
