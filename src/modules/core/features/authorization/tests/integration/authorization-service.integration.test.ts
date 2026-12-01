import { describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { OrganizationType } from "@/building-blocks/domain/organization-type";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { prisma } from "@/building-blocks/infrastructure/database";
import { logger } from "@/building-blocks/infrastructure/logging";
import {
    blockOrganization,
    createConcedent,
} from "@/tests/integration/shared-initial-data-factory";
import { signInAsUser, signOut } from "@/tests/integration/test-auth";
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";

const concedentAdministratorPermission = {
    concedents: [authorizationPermissions.concedents.manage],
} as const;

async function signInWithoutOrganization(email: string): Promise<string> {
    const now = new Date();
    const user = await prisma.user.create({
        data: {
            id: createUuid(),
            firstName: "Unaffiliated",
            lastName: "User",
            email: email.toLowerCase(),
            emailVerified: true,
            createdAt: now,
            updatedAt: now,
        },
    });
    await signInAsUser(user.id);

    return user.id;
}

describe("authorizationService.getCurrentUserContext", () => {
    describe("success", () => {
        it("returns the context of the signed-in user with their active organization", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Aspenford Municipality",
                concedentName: "Aspenford Roads Concedent",
                signInAsConcedent: true,
            });

            // Act
            const currentUser =
                await authorizationService.getCurrentUserContext();

            // Assert
            expect(currentUser?.id).toBe(concedent.employeeUserId);
            expect(currentUser?.activeOrganizationId).toBe(
                concedent.organizationId,
            );
            expect(currentUser?.activeOrganizationType).toBe(
                OrganizationType.Concedent,
            );
        });

        it("returns null for an unauthenticated caller", async () => {
            // Arrange
            signOut();

            // Act
            const currentUser =
                await authorizationService.getCurrentUserContext();

            // Assert
            expect(currentUser).toBeNull();
        });
    });
});

describe("authorizationService.getRequiredCurrentUserContext", () => {
    describe("success", () => {
        it("returns the context of the signed-in user", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Berryhill Municipality",
                concedentName: "Berryhill Roads Concedent",
                signInAsConcedent: true,
            });

            // Act
            const currentUser =
                await authorizationService.getRequiredCurrentUserContext();

            // Assert
            expect(currentUser.id).toBe(concedent.employeeUserId);
        });
    });

    describe("failure", () => {
        it("rejects an unauthenticated caller", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(
                authorizationService.getRequiredCurrentUserContext(),
            ).rejects.toThrow();
        });
    });
});

describe("authorizationService.getRequiredCurrentActiveOrganization", () => {
    describe("success", () => {
        it("returns the active organization of the signed-in user", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Cedarmoor Municipality",
                concedentName: "Cedarmoor Roads Concedent",
                signInAsConcedent: true,
            });

            // Act
            const activeOrganization =
                await authorizationService.getRequiredCurrentActiveOrganization();

            // Assert
            expect(activeOrganization.id).toBe(concedent.organizationId);
            expect(activeOrganization.type).toBe(OrganizationType.Concedent);
        });
    });

    describe("failure", () => {
        it("rejects a signed-in user without an active organization", async () => {
            // Arrange
            await signInWithoutOrganization(
                "authorization-service-no-org@example.test",
            );

            // Act / Assert
            await expect(
                authorizationService.getRequiredCurrentActiveOrganization(),
            ).rejects.toThrow();
        });
    });
});

describe("authorizationService.isUserLoggedIn", () => {
    describe("success", () => {
        it("returns true for an authenticated caller", async () => {
            // Arrange
            await createConcedent({
                organizationName: "Dunesmere Municipality",
                concedentName: "Dunesmere Roads Concedent",
                signInAsConcedent: true,
            });

            // Act
            const isLoggedIn = await authorizationService.isUserLoggedIn();

            // Assert
            expect(isLoggedIn).toBe(true);
        });

        it("returns false for an unauthenticated caller", async () => {
            // Arrange
            signOut();

            // Act
            const isLoggedIn = await authorizationService.isUserLoggedIn();

            // Assert
            expect(isLoggedIn).toBe(false);
        });
    });
});

describe("authorizationService.hasPermissions", () => {
    describe("success", () => {
        it("grants a concedent administrator while the organization is active", async () => {
            // Arrange
            await createConcedent({
                organizationName: "Brackenfell Municipality",
                concedentName: "Brackenfell Roads Concedent",
                signInAsConcedent: true,
            });

            // Act
            const isAuthorized = await authorizationService.hasPermissions({
                permissions: concedentAdministratorPermission,
            });

            // Assert
            expect(isAuthorized).toBe(true);
        });

        it("grants a concedent administrator the organization dashboard view permission", async () => {
            // Arrange
            await createConcedent({
                organizationName: "Glenharbor Municipality",
                concedentName: "Glenharbor Roads Concedent",
                signInAsConcedent: true,
            });

            // Act
            const isAuthorized = await authorizationService.hasPermissions({
                permissions: {
                    organization: [
                        authorizationPermissions.organization.viewDashboard,
                    ],
                },
            });

            // Assert
            expect(isAuthorized).toBe(true);
        });

        it("denies a concedent administrator a permission their role lacks", async () => {
            // Arrange
            await createConcedent({
                organizationName: "Emberton Municipality",
                concedentName: "Emberton Roads Concedent",
                signInAsConcedent: true,
            });

            // Act
            const isAuthorized = await authorizationService.hasPermissions({
                permissions: {
                    concedents: [authorizationPermissions.concedents.manageAll],
                },
            });

            // Assert
            expect(isAuthorized).toBe(false);
        });

        it("denies when no permissions are requested", async () => {
            // Arrange
            await createConcedent({
                organizationName: "Fernwick Municipality",
                concedentName: "Fernwick Roads Concedent",
                signInAsConcedent: true,
            });

            // Act
            const isAuthorized = await authorizationService.hasPermissions({
                permissions: {},
            });

            // Assert
            expect(isAuthorized).toBe(false);
        });

        it("denies and logs an attempt to reach an organization the user is not a member of", async () => {
            // Arrange
            const { organizationId: otherOrganizationId } =
                await createConcedent({
                    organizationName: uniqueName("Marlowe Municipality"),
                    concedentName: uniqueName("Marlowe Roads Concedent"),
                    invitationEmail: uniqueEmail("marlowe-administrator"),
                });
            await createConcedent({
                organizationName: uniqueName("Havenbrook Municipality"),
                concedentName: uniqueName("Havenbrook Roads Concedent"),
                invitationEmail: uniqueEmail("havenbrook-administrator"),
                signInAsConcedent: true,
            });
            const loggerDebugSpy = vi.spyOn(logger, "debug");
            const loggerErrorSpy = vi.spyOn(logger, "error");

            // Act
            const isAuthorized = await authorizationService.hasPermissions({
                organizationId: otherOrganizationId,
                permissions: concedentAdministratorPermission,
            });

            // Assert
            expect(isAuthorized).toBe(false);
            expect(loggerDebugSpy).toHaveBeenCalledWith(
                "authorizationService.hasPermissions denied: not an organization member",
                { organizationId: otherOrganizationId },
            );
            expect(loggerErrorSpy).not.toHaveBeenCalled();
            loggerDebugSpy.mockRestore();
            loggerErrorSpy.mockRestore();
        });

        it("denies a concedent administrator once the organization is blocked", async () => {
            // Arrange
            const { organizationId } = await createConcedent({
                organizationName: "Ironvale Municipality",
                concedentName: "Ironvale Roads Concedent",
                signInAsConcedent: true,
            });
            await blockOrganization(organizationId);

            // Act
            const isAuthorized = await authorizationService.hasPermissions({
                permissions: concedentAdministratorPermission,
            });

            // Assert
            expect(isAuthorized).toBe(false);
        });
    });
});

describe("authorizationService.requirePermissions", () => {
    describe("success", () => {
        it("allows a concedent administrator while the organization is active", async () => {
            // Arrange
            await createConcedent({
                organizationName: "Thistledown Municipality",
                concedentName: "Thistledown Roads Concedent",
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                authorizationService.requirePermissions({
                    permissions: concedentAdministratorPermission,
                }),
            ).resolves.toBeUndefined();
        });
    });

    describe("failure", () => {
        it("forbids a concedent administrator once the organization is blocked", async () => {
            // Arrange
            const { organizationId } = await createConcedent({
                organizationName: "Thornfield Municipality",
                concedentName: "Thornfield Roads Concedent",
                signInAsConcedent: true,
            });
            await blockOrganization(organizationId);

            // Act / Assert
            await expect(
                authorizationService.requirePermissions({
                    permissions: concedentAdministratorPermission,
                }),
            ).rejects.toThrow();
        });

        it("forbids when the blocked organization is passed explicitly", async () => {
            // Arrange
            const { organizationId } = await createConcedent({
                organizationName: "Cliffmoor Municipality",
                concedentName: "Cliffmoor Roads Concedent",
                signInAsConcedent: true,
            });
            await blockOrganization(organizationId);

            // Act / Assert
            await expect(
                authorizationService.requirePermissions({
                    organizationId,
                    permissions: concedentAdministratorPermission,
                }),
            ).rejects.toThrow();
        });
    });
});

describe("authorizationService.requireNotBlockedOrganization", () => {
    describe("success", () => {
        it("resolves for an active organization", async () => {
            // Arrange
            const { organizationId } = await createConcedent({
                organizationName: "Sunhollow Municipality",
                concedentName: "Sunhollow Roads Concedent",
            });

            // Act / Assert
            await expect(
                authorizationService.requireNotBlockedOrganization(
                    organizationId,
                ),
            ).resolves.toBeUndefined();
        });
    });

    describe("failure", () => {
        it("forbids a blocked organization", async () => {
            // Arrange
            const { organizationId } = await createConcedent({
                organizationName: "Duskmere Municipality",
                concedentName: "Duskmere Roads Concedent",
            });
            await blockOrganization(organizationId);

            // Act / Assert
            await expect(
                authorizationService.requireNotBlockedOrganization(
                    organizationId,
                ),
            ).rejects.toThrow();
        });
    });
});
