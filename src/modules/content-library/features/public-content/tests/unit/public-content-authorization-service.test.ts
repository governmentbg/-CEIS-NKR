import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/infrastructure/authorization", () => ({
    authorizationService: {
        requirePermissions: vi.fn(),
        hasPermissions: vi.fn(),
    },
    authorizationPermissions: {
        publicContent: { manageAll: "manage_all" },
    },
}));

import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { publicContentAuthorizationService } from "../../public-content-authorization-service";

const requirePermissions = vi.mocked(authorizationService.requirePermissions);
const hasPermissions = vi.mocked(authorizationService.hasPermissions);

const manageAllPublicContent = { publicContent: ["manage_all"] };

beforeEach(() => {
    vi.clearAllMocks();
});

describe("publicContentAuthorizationService.requirePublicContentManageAll", () => {
    describe("success", () => {
        it("checks the publicContent manageAll permission", async () => {
            // Act
            await publicContentAuthorizationService.requirePublicContentManageAll();

            // Assert
            expect(requirePermissions).toHaveBeenCalledWith({
                permissions: manageAllPublicContent,
            });
        });
    });
});

describe("publicContentAuthorizationService.hasPublicContentManageAll", () => {
    describe("success", () => {
        it("returns true when the permission is granted", async () => {
            // Arrange
            hasPermissions.mockResolvedValue(true);

            // Act
            const result =
                await publicContentAuthorizationService.hasPublicContentManageAll();

            // Assert
            expect(hasPermissions).toHaveBeenCalledWith({
                permissions: manageAllPublicContent,
            });
            expect(result).toBe(true);
        });

        it("returns false when the permission is missing", async () => {
            // Arrange
            hasPermissions.mockResolvedValue(false);

            // Act
            const result =
                await publicContentAuthorizationService.hasPublicContentManageAll();

            // Assert
            expect(result).toBe(false);
        });
    });
});
