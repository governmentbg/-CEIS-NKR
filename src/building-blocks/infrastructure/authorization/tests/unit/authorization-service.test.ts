import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
    headers: vi.fn(),
}));
vi.mock("next/navigation", () => ({
    forbidden: vi.fn(),
    unauthorized: vi.fn(),
}));
vi.mock("@/building-blocks/infrastructure/authentication/better-auth", () => ({
    getAuth: vi.fn(),
}));
vi.mock(
    "@/building-blocks/infrastructure/authentication/active-organization-read-only-repository",
    () => ({
        activeOrganizationReadOnlyRepository: {
            findOrganizationStatusById: vi.fn(),
        },
    }),
);
vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: { debug: vi.fn(), error: vi.fn() },
}));

import { organizationStatus } from "../../../../domain/organization-status";
import { OrganizationType } from "../../../../domain/organization-type";
import { activeOrganizationReadOnlyRepository } from "../../../authentication/active-organization-read-only-repository";
import { getAuth } from "../../../authentication/better-auth";
import { authorizationService } from "../../authorization-service";
import { authorizationPermissions } from "../../permissions";

const getSessionApi = vi.fn();
const hasPermissionApi = vi.fn();
const findOrganizationStatusById = vi.mocked(
    activeOrganizationReadOnlyRepository.findOrganizationStatusById,
);

const userId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";
const activeOrganizationId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6c";
const requestHeaders = new Headers({ cookie: "session=abc" });

function sessionWith({
    activeOrganizationType = OrganizationType.Concedent,
    name = "Иван",
    lastName,
}: {
    readonly activeOrganizationType?: string | null;
    readonly name?: string | null;
    readonly lastName?: string | null;
}) {
    return {
        session: {
            activeOrganizationId,
            activeOrganizationType,
        },
        user: {
            id: userId,
            email: "ivan@example.test",
            name,
            lastName,
            culture: "bg",
        },
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getAuth).mockReturnValue({
        api: {
            getSession: getSessionApi,
            hasPermission: hasPermissionApi,
        },
    } as never);
    findOrganizationStatusById.mockResolvedValue(
        organizationStatus.active as never,
    );
});

describe("authorizationService", () => {
    describe("getCurrentUserContext", () => {
        describe("success", () => {
            it("defaults a missing first name to an empty string and a missing last name to null", async () => {
                // Arrange
                getSessionApi.mockResolvedValue(
                    sessionWith({ name: null, lastName: undefined }),
                );

                // Act
                const context =
                    await authorizationService.getCurrentUserContext(
                        requestHeaders,
                    );

                // Assert
                expect(getSessionApi).toHaveBeenCalledWith({
                    headers: requestHeaders,
                });
                expect(context).toMatchObject({
                    id: userId,
                    activeOrganizationId,
                    activeOrganizationType: OrganizationType.Concedent,
                    firstName: "",
                    lastName: null,
                });
            });
        });

        describe("failure", () => {
            it("throws for an active organization type the session does not recognise", async () => {
                // Arrange
                const unknownType = "UnknownType";
                getSessionApi.mockResolvedValue(
                    sessionWith({ activeOrganizationType: unknownType }),
                );

                // Act
                const responsePromise =
                    authorizationService.getCurrentUserContext(requestHeaders);

                // Assert
                await expect(responsePromise).rejects.toThrow(
                    `Unknown organization type returned by session: ${unknownType}`,
                );
            });
        });
    });

    describe("hasPermissions", () => {
        describe("success", () => {
            it("asks Better Auth for the registry permission the request carries", async () => {
                // Arrange
                const permissions = {
                    registry: [authorizationPermissions.registry.viewAudit],
                };
                getSessionApi.mockResolvedValue(sessionWith({}));
                hasPermissionApi.mockResolvedValue({ success: true });

                // Act
                const allowed = await authorizationService.hasPermissions({
                    permissions: permissions as never,
                    requestHeaders,
                });

                // Assert
                expect(hasPermissionApi).toHaveBeenCalledWith({
                    body: { permissions: { registry: permissions.registry } },
                    headers: requestHeaders,
                });
                expect(allowed).toBe(true);
            });

            it("returns false without asking Better Auth when a resource carries no permission entries", async () => {
                // Arrange
                const permissions = { registry: undefined };

                // Act
                const allowed = await authorizationService.hasPermissions({
                    permissions: permissions as never,
                    requestHeaders,
                });

                // Assert
                expect(allowed).toBe(false);
                expect(hasPermissionApi).not.toHaveBeenCalled();
            });
        });
    });
});
