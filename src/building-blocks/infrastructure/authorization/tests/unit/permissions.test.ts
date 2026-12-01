import { describe, expect, it } from "vitest";

import {
    authorizationPermissions,
    authorizationRoleNames,
    authorizationRoles,
} from "../../permissions";

describe("authorizationRoles", () => {
    describe("success", () => {
        it.each(Object.entries(authorizationRoles))(
            "grants the %s role the organization dashboard view permission",
            (_roleName, role) => {
                // Arrange
                const dashboardPermission = {
                    organization: [
                        authorizationPermissions.organization.viewDashboard,
                    ],
                } as const;

                // Act
                const result = role.authorize(dashboardPermission);

                // Assert
                expect(result.success).toBe(true);
            },
        );

        it.each(
            Object.entries(authorizationRoles).filter(
                ([roleName]) =>
                    roleName === authorizationRoleNames.systemModerator,
            ),
        )(
            "grants the %s role the publicContent manageAll permission",
            (_roleName, role) => {
                // Arrange
                const manageAllPublicContent = {
                    publicContent: [
                        authorizationPermissions.publicContent.manageAll,
                    ],
                } as const;

                // Act
                const result = role.authorize(manageAllPublicContent);

                // Assert
                expect(result.success).toBe(true);
            },
        );

        it.each(
            Object.entries(authorizationRoles).filter(
                ([roleName]) =>
                    roleName === authorizationRoleNames.systemModerator,
            ),
        )(
            "grants the %s role the news manageAll permission",
            (_roleName, role) => {
                // Arrange
                const manageAllNews = {
                    news: [authorizationPermissions.news.manageAll],
                } as const;

                // Act
                const result = role.authorize(manageAllNews);

                // Assert
                expect(result.success).toBe(true);
            },
        );

        it.each(
            Object.entries(authorizationRoles).filter(
                ([roleName]) =>
                    roleName ===
                    authorizationRoleNames.systemGlobalAdministrator,
            ),
        )(
            "grants the %s role the systemPages manageAll permission",
            (_roleName, role) => {
                // Arrange
                const manageAllSystemPages = {
                    systemPages: [
                        authorizationPermissions.systemPages.manageAll,
                    ],
                } as const;

                // Act
                const result = role.authorize(manageAllSystemPages);

                // Assert
                expect(result.success).toBe(true);
            },
        );
    });

    describe("failure", () => {
        it.each(
            Object.entries(authorizationRoles).filter(
                ([roleName]) =>
                    roleName !== authorizationRoleNames.systemModerator,
            ),
        )(
            "denies the %s role the publicContent manageAll permission",
            (_roleName, role) => {
                // Arrange
                const manageAllPublicContent = {
                    publicContent: [
                        authorizationPermissions.publicContent.manageAll,
                    ],
                } as const;

                // Act
                const result = role.authorize(manageAllPublicContent);

                // Assert
                expect(result.success).toBe(false);
            },
        );

        it.each(
            Object.entries(authorizationRoles).filter(
                ([roleName]) =>
                    roleName !== authorizationRoleNames.systemModerator,
            ),
        )(
            "denies the %s role the news manageAll permission",
            (_roleName, role) => {
                // Arrange
                const manageAllNews = {
                    news: [authorizationPermissions.news.manageAll],
                } as const;

                // Act
                const result = role.authorize(manageAllNews);

                // Assert
                expect(result.success).toBe(false);
            },
        );

        it.each(
            Object.entries(authorizationRoles).filter(
                ([roleName]) =>
                    roleName !==
                    authorizationRoleNames.systemGlobalAdministrator,
            ),
        )(
            "denies the %s role the systemPages manageAll permission",
            (_roleName, role) => {
                // Arrange
                const manageAllSystemPages = {
                    systemPages: [
                        authorizationPermissions.systemPages.manageAll,
                    ],
                } as const;

                // Act
                const result = role.authorize(manageAllSystemPages);

                // Assert
                expect(result.success).toBe(false);
            },
        );
    });
});
