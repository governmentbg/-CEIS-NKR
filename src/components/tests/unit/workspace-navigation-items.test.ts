import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { OrganizationType } from "@/building-blocks/domain/organization-type";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import {
    getFirstVisibleWorkspaceUrl,
    getWorkspaceNavigation,
} from "../../workspace-navigation-items";

vi.mock(
    "@/building-blocks/application/localization",
    async (importOriginal) => ({
        ...(await importOriginal()),
        getTranslator: async () => (keyword: string) => keyword,
    }),
);

vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal()),
        authorizationService: {
            getCurrentUserContext: vi.fn(),
            hasPermissions: vi.fn(),
        },
    }),
);

const adminOrganizationId = "11111111-1111-7111-8111-111111111111";
const concedentOrganizationId = "22222222-2222-7222-8222-222222222222";
const otherConcedentOrganizationId = "33333333-3333-7333-8333-333333333333";

function currentUser(
    activeOrganizationType: OrganizationType | null,
    activeOrganizationId: string | null,
) {
    return { activeOrganizationId, activeOrganizationType };
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(authorizationService.hasPermissions).mockResolvedValue(true);
});

describe("getWorkspaceNavigation", () => {
    describe("success", () => {
        it("lists every system administration item in order, grouped as the item declares", async () => {
            // Arrange
            vi.mocked(
                authorizationService.getCurrentUserContext,
            ).mockResolvedValue(
                currentUser(
                    OrganizationType.SystemAdmin,
                    adminOrganizationId,
                ) as never,
            );

            // Act
            const navigation = await getWorkspaceNavigation();

            // Assert
            expect(navigation?.ariaLabel).toBe(
                str.core.workspaces.navigation.label,
            );
            expect(navigation?.items[0]).toEqual({
                group: "main",
                label: str.core.workspaces.navigation.concedents,
                url: "/admin/concedents",
            });
            expect(navigation?.items).toContainEqual({
                group: "content-library",
                label: str.core.workspaces.navigation.filesAndFolders,
                url: "/admin/file-management",
            });
            const urls = navigation?.items.map((item) => item.url) ?? [];
            expect(urls.indexOf("/admin/concedents")).toBeLessThan(
                urls.indexOf("/admin/users"),
            );
        });

        it("lists the concedent's workspace items for the given organization", async () => {
            // Arrange
            vi.mocked(
                authorizationService.getCurrentUserContext,
            ).mockResolvedValue(
                currentUser(
                    OrganizationType.Concedent,
                    concedentOrganizationId,
                ) as never,
            );

            // Act
            const navigation = await getWorkspaceNavigation();

            // Assert
            expect(navigation?.items.map((item) => item.url)).toEqual([
                `/concedent/${concedentOrganizationId}/procedures`,
                `/concedent/${concedentOrganizationId}/concessions`,
                `/concedent/${concedentOrganizationId}/file-management`,
                `/concedent/${concedentOrganizationId}/concedent-profile`,
                `/concedent/${concedentOrganizationId}/employees`,
                `/concedent/${concedentOrganizationId}/invitations`,
            ]);
            expect(navigation?.items.map((item) => item.group)).toEqual([
                "main",
                "main",
                "content-library",
                "organization",
                "organization",
                "organization",
            ]);
        });

        it("returns null when the session has no active organization", async () => {
            // Arrange
            vi.mocked(
                authorizationService.getCurrentUserContext,
            ).mockResolvedValue(currentUser(null, null) as never);

            // Act
            const navigation = await getWorkspaceNavigation();

            // Assert
            expect(navigation).toBeNull();
            expect(authorizationService.hasPermissions).not.toHaveBeenCalled();
        });
    });
});

describe("getFirstVisibleWorkspaceUrl", () => {
    describe("success", () => {
        it("returns the first item the user may open in the organization passed in", async () => {
            // Arrange
            vi.mocked(
                authorizationService.getCurrentUserContext,
            ).mockResolvedValue(
                currentUser(
                    OrganizationType.Concedent,
                    concedentOrganizationId,
                ) as never,
            );
            vi.mocked(authorizationService.hasPermissions).mockImplementation(
                async ({ permissions }) => "procedures" in permissions,
            );

            // Act
            const url = await getFirstVisibleWorkspaceUrl(
                otherConcedentOrganizationId,
            );

            // Assert
            expect(url).toBe(
                `/concedent/${otherConcedentOrganizationId}/procedures`,
            );
        });

        it("uses the active organization when none is passed in", async () => {
            // Arrange
            vi.mocked(
                authorizationService.getCurrentUserContext,
            ).mockResolvedValue(
                currentUser(
                    OrganizationType.Concedent,
                    concedentOrganizationId,
                ) as never,
            );
            vi.mocked(authorizationService.hasPermissions).mockImplementation(
                async ({ permissions }) => "concessions" in permissions,
            );

            // Act
            const url = await getFirstVisibleWorkspaceUrl();

            // Assert
            expect(url).toBe(
                `/concedent/${concedentOrganizationId}/concessions`,
            );
        });

        it("returns null when the user may open none of the items", async () => {
            // Arrange
            vi.mocked(
                authorizationService.getCurrentUserContext,
            ).mockResolvedValue(
                currentUser(
                    OrganizationType.SystemAdmin,
                    adminOrganizationId,
                ) as never,
            );
            vi.mocked(authorizationService.hasPermissions).mockResolvedValue(
                false,
            );

            // Act
            const url = await getFirstVisibleWorkspaceUrl();

            // Assert
            expect(url).toBeNull();
        });

        it("returns null when there is no active organization", async () => {
            // Arrange
            vi.mocked(
                authorizationService.getCurrentUserContext,
            ).mockResolvedValue(currentUser(null, null) as never);

            // Act
            const url = await getFirstVisibleWorkspaceUrl();

            // Assert
            expect(url).toBeNull();
        });
    });
});
