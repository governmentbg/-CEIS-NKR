import { beforeEach, describe, expect, it, vi } from "vitest";

const { redirectMock } = vi.hoisted(() => ({
    redirectMock: vi.fn((path: string) => {
        throw new Error(`REDIRECT:${path}`);
    }),
}));

vi.mock("next/navigation", () => ({
    redirect: redirectMock,
}));
vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/authorization")
        >()),
        authorizationService: {
            getCurrentUserContext: vi.fn(),
        },
        organizationService: {
            setActiveOrganization: vi.fn(),
        },
    }),
);

import { OrganizationType } from "@/building-blocks/domain/organization-type";
import {
    authorizationService,
    organizationService,
} from "@/building-blocks/infrastructure/authorization";
import {
    getCurrentWorkspaceLink,
    getCurrentWorkspacePath,
    getWorkspacePathForOrganizationType,
    redirectLoggedInUserToWorkspace,
    redirectToCurrentConcedentWorkspace,
    requireConcedentOrganizationWorkspace,
    requireCurrentOrganizationWorkspace,
} from "../../routing/organization-workspace-routing";

const getCurrentUserContextMock = vi.mocked(
    authorizationService.getCurrentUserContext,
);
const setActiveOrganizationMock = vi.mocked(
    organizationService.setActiveOrganization,
);

const userId = "11111111-1111-7111-8111-111111111111";
const concedentId = "22222222-2222-7222-8222-222222222222";
const otherOrganizationId = "33333333-3333-7333-8333-333333333333";

function signedInUser(
    activeOrganizationType: OrganizationType | null,
    activeOrganizationId: string | null,
) {
    return {
        id: userId,
        activeOrganizationType,
        activeOrganizationId,
    } as never;
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getWorkspacePathForOrganizationType", () => {
    describe("success", () => {
        it("returns the admin workspace for a system administrator organization", () => {
            // Arrange
            const organizationType = OrganizationType.SystemAdmin;

            // Act
            const path = getWorkspacePathForOrganizationType(organizationType);

            // Assert
            expect(path).toBe("/admin");
        });

        it("returns the workspace of the given concedent organization", () => {
            // Arrange
            const organizationType = OrganizationType.Concedent;

            // Act
            const path = getWorkspacePathForOrganizationType(
                organizationType,
                concedentId,
            );

            // Assert
            expect(path).toBe(`/concedent/${concedentId}`);
        });

        it("returns the bare concedent workspace when no organization id is given", () => {
            // Arrange
            const organizationType = OrganizationType.Concedent;

            // Act
            const path = getWorkspacePathForOrganizationType(
                organizationType,
                null,
            );

            // Assert
            expect(path).toBe("/concedent");
        });
    });
});

describe("getCurrentWorkspacePath", () => {
    describe("success", () => {
        it("returns the workspace of the active organization", async () => {
            // Arrange
            getCurrentUserContextMock.mockResolvedValue(
                signedInUser(OrganizationType.Concedent, concedentId),
            );

            // Act
            const path = await getCurrentWorkspacePath();

            // Assert
            expect(path).toBe(`/concedent/${concedentId}`);
        });

        it("returns the root path when the user has no active organization", async () => {
            // Arrange
            getCurrentUserContextMock.mockResolvedValue(
                signedInUser(null, null),
            );

            // Act
            const path = await getCurrentWorkspacePath();

            // Assert
            expect(path).toBe("/");
        });
    });
});

describe("getCurrentWorkspaceLink", () => {
    describe("success", () => {
        it("returns the workspace link of the active organization", async () => {
            // Arrange
            getCurrentUserContextMock.mockResolvedValue(
                signedInUser(OrganizationType.Concedent, concedentId),
            );

            // Act
            const link = await getCurrentWorkspaceLink();

            // Assert
            expect(link?.url).toBe(`/concedent/${concedentId}`);
        });

        it("returns no link when no user is signed in", async () => {
            // Arrange
            getCurrentUserContextMock.mockResolvedValue(null);

            // Act
            const link = await getCurrentWorkspaceLink();

            // Assert
            expect(link).toBeNull();
        });

        it("returns no link when the active organization id is missing", async () => {
            // Arrange
            getCurrentUserContextMock.mockResolvedValue(
                signedInUser(OrganizationType.Concedent, null),
            );

            // Act
            const link = await getCurrentWorkspaceLink();

            // Assert
            expect(link).toBeNull();
        });
    });
});

describe("redirectLoggedInUserToWorkspace", () => {
    describe("failure", () => {
        it("redirects a signed-out visitor to the login page", async () => {
            // Arrange
            getCurrentUserContextMock.mockResolvedValue(null);

            // Act
            const redirecting = redirectLoggedInUserToWorkspace();

            // Assert
            await expect(redirecting).rejects.toThrow("REDIRECT:/login");
        });

        it("redirects a user to the workspace of the active organization", async () => {
            // Arrange
            getCurrentUserContextMock.mockResolvedValue(
                signedInUser(OrganizationType.Concedent, concedentId),
            );

            // Act
            const redirecting = redirectLoggedInUserToWorkspace();

            // Assert
            await expect(redirecting).rejects.toThrow(
                `REDIRECT:/concedent/${concedentId}`,
            );
        });

        it("redirects a user without an active organization to the no-organization page", async () => {
            // Arrange
            getCurrentUserContextMock.mockResolvedValue(
                signedInUser(null, null),
            );

            // Act
            const redirecting = redirectLoggedInUserToWorkspace();

            // Assert
            await expect(redirecting).rejects.toThrow(
                "REDIRECT:/no-organization",
            );
        });
    });
});

describe("requireCurrentOrganizationWorkspace", () => {
    describe("success", () => {
        it("allows the user when the active organization has the required type", async () => {
            // Arrange
            getCurrentUserContextMock.mockResolvedValue(
                signedInUser(OrganizationType.Concedent, concedentId),
            );

            // Act
            const requiring = requireCurrentOrganizationWorkspace(
                OrganizationType.Concedent,
            );

            // Assert
            await expect(requiring).resolves.toBeUndefined();
        });
    });

    describe("failure", () => {
        it("redirects a signed-out visitor to the login page", async () => {
            // Arrange
            getCurrentUserContextMock.mockResolvedValue(null);

            // Act
            const requiring = requireCurrentOrganizationWorkspace(
                OrganizationType.Concedent,
            );

            // Assert
            await expect(requiring).rejects.toThrow("REDIRECT:/login");
        });

        it("redirects to the no-organization page when the active organization of a different type has no id", async () => {
            // Arrange
            getCurrentUserContextMock.mockResolvedValue(
                signedInUser(OrganizationType.SystemAdmin, null),
            );

            // Act
            const requiring = requireCurrentOrganizationWorkspace(
                OrganizationType.Concedent,
            );

            // Assert
            await expect(requiring).rejects.toThrow(
                "REDIRECT:/no-organization",
            );
        });

        it("redirects to the workspace of the active organization when its type differs", async () => {
            // Arrange
            getCurrentUserContextMock.mockResolvedValue(
                signedInUser(OrganizationType.SystemAdmin, otherOrganizationId),
            );

            // Act
            const requiring = requireCurrentOrganizationWorkspace(
                OrganizationType.Concedent,
            );

            // Assert
            await expect(requiring).rejects.toThrow("REDIRECT:/admin");
        });
    });
});

describe("redirectToCurrentConcedentWorkspace", () => {
    describe("failure", () => {
        it("redirects an active concedent to its own workspace", async () => {
            // Arrange
            getCurrentUserContextMock.mockResolvedValue(
                signedInUser(OrganizationType.Concedent, concedentId),
            );

            // Act
            const redirecting = redirectToCurrentConcedentWorkspace();

            // Assert
            await expect(redirecting).rejects.toThrow(
                `REDIRECT:/concedent/${concedentId}`,
            );
        });

        it("redirects a user active in another organization type to that workspace", async () => {
            // Arrange
            getCurrentUserContextMock.mockResolvedValue(
                signedInUser(OrganizationType.SystemAdmin, otherOrganizationId),
            );

            // Act
            const redirecting = redirectToCurrentConcedentWorkspace();

            // Assert
            await expect(redirecting).rejects.toThrow("REDIRECT:/admin");
        });

        it("redirects a user without an active organization to the no-organization page", async () => {
            // Arrange
            getCurrentUserContextMock.mockResolvedValue(
                signedInUser(null, null),
            );

            // Act
            const redirecting = redirectToCurrentConcedentWorkspace();

            // Assert
            await expect(redirecting).rejects.toThrow(
                "REDIRECT:/no-organization",
            );
        });
    });
});

describe("requireConcedentOrganizationWorkspace", () => {
    describe("success", () => {
        it("allows the concedent organization that the user has activated", async () => {
            // Arrange
            setActiveOrganizationMock.mockResolvedValue({
                isSuccess: true,
            } as never);
            getCurrentUserContextMock.mockResolvedValue(
                signedInUser(OrganizationType.Concedent, concedentId),
            );

            // Act
            const requiring =
                requireConcedentOrganizationWorkspace(concedentId);

            // Assert
            await expect(requiring).resolves.toBeUndefined();
            expect(setActiveOrganizationMock).toHaveBeenCalledWith({
                organizationId: concedentId,
            });
        });
    });

    describe("failure", () => {
        it("redirects to the root for an organization id that is not a UUID", async () => {
            // Arrange
            const invalidOrganizationId = "not-a-uuid";

            // Act
            const requiring = requireConcedentOrganizationWorkspace(
                invalidOrganizationId,
            );

            // Assert
            await expect(requiring).rejects.toThrow(new Error("REDIRECT:/"));
            expect(setActiveOrganizationMock).not.toHaveBeenCalled();
        });

        it("redirects to the root when the organization cannot be activated", async () => {
            // Arrange
            setActiveOrganizationMock.mockResolvedValue({
                isSuccess: false,
            } as never);

            // Act
            const requiring =
                requireConcedentOrganizationWorkspace(concedentId);

            // Assert
            await expect(requiring).rejects.toThrow(new Error("REDIRECT:/"));
        });

        it("redirects to the root when the activated organization is a different one", async () => {
            // Arrange
            setActiveOrganizationMock.mockResolvedValue({
                isSuccess: true,
            } as never);
            getCurrentUserContextMock.mockResolvedValue(
                signedInUser(OrganizationType.Concedent, otherOrganizationId),
            );

            // Act
            const requiring =
                requireConcedentOrganizationWorkspace(concedentId);

            // Assert
            await expect(requiring).rejects.toThrow(new Error("REDIRECT:/"));
        });

        it("redirects to the root when the activated organization is not a concedent", async () => {
            // Arrange
            setActiveOrganizationMock.mockResolvedValue({
                isSuccess: true,
            } as never);
            getCurrentUserContextMock.mockResolvedValue(
                signedInUser(OrganizationType.SystemAdmin, concedentId),
            );

            // Act
            const requiring =
                requireConcedentOrganizationWorkspace(concedentId);

            // Assert
            await expect(requiring).rejects.toThrow(new Error("REDIRECT:/"));
        });

        it("redirects a signed-out visitor to the login page", async () => {
            // Arrange
            setActiveOrganizationMock.mockResolvedValue({
                isSuccess: true,
            } as never);
            getCurrentUserContextMock.mockResolvedValue(null);

            // Act
            const requiring =
                requireConcedentOrganizationWorkspace(concedentId);

            // Assert
            await expect(requiring).rejects.toThrow("REDIRECT:/login");
        });
    });
});
