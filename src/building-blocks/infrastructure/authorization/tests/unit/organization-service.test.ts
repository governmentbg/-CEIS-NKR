import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
    headers: vi.fn(),
}));
vi.mock("@/building-blocks/infrastructure/authentication/better-auth", () => ({
    getAuth: vi.fn(),
}));
vi.mock(
    "@/building-blocks/infrastructure/authorization/authorization-service",
    () => ({
        authorizationService: {
            requireNotBlockedOrganization: vi.fn(),
        },
    }),
);

import { headers } from "next/headers";
import { str } from "../../../../application/localization";
import { failureKind, success } from "../../../../domain/result";
import { getAuth } from "../../../authentication/better-auth";
import { authorizationService } from "../../authorization-service";
import { organizationService } from "../../organization-service";

const addMemberApi = vi.fn();
const setActiveOrganizationApi = vi.fn();
const requireNotBlockedOrganization = vi.mocked(
    authorizationService.requireNotBlockedOrganization,
);
const headersMock = vi.mocked(headers);

const organizationId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";
const userId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6c";
const role = "organization_officer";
const requestHeaders = new Headers({ cookie: "session=abc" });
const currentHeaders = new Headers({ cookie: "session=current" });

function apiError(error: { status?: number; code?: string }) {
    return Object.assign(new Error("better auth error"), error);
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getAuth).mockReturnValue({
        api: {
            addMember: addMemberApi,
            setActiveOrganization: setActiveOrganizationApi,
        },
    } as never);
    headersMock.mockResolvedValue(currentHeaders);
});

describe("organizationService", () => {
    describe("addOrganizationMember", () => {
        describe("success", () => {
            it("adds the member with the parsed role names using the given request headers", async () => {
                // Arrange
                addMemberApi.mockResolvedValue({});

                // Act
                const result = await organizationService.addOrganizationMember({
                    organizationId,
                    requestHeaders,
                    role,
                    userId,
                });

                // Assert
                expect(addMemberApi).toHaveBeenCalledWith({
                    body: { organizationId, role: [role], userId },
                    headers: requestHeaders,
                });
                expect(result).toEqual(success());
            });

            it("reads the current request headers when none are given", async () => {
                // Arrange
                addMemberApi.mockResolvedValue({});

                // Act
                await organizationService.addOrganizationMember({
                    organizationId,
                    role,
                    userId,
                });

                // Assert
                expect(headersMock).toHaveBeenCalledTimes(1);
                expect(addMemberApi).toHaveBeenCalledWith({
                    body: { organizationId, role: [role], userId },
                    headers: currentHeaders,
                });
            });
        });

        describe("failure", () => {
            it("returns a state failure when the user is already a member", async () => {
                // Arrange
                addMemberApi.mockRejectedValue(
                    apiError({
                        code: "USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION",
                    }),
                );

                // Act
                const result = await organizationService.addOrganizationMember({
                    organizationId,
                    role,
                    userId,
                });

                // Assert
                expect(result).toEqual({
                    isSuccess: false,
                    error: {
                        kind: failureKind.state,
                        messageKeyword:
                            str.core.invitations.errors
                                .alreadyMemberOfOrganization,
                    },
                });
            });

            it.each([
                "ORGANIZATION_MEMBERSHIP_LIMIT_REACHED",
                "Organization membership limit reached",
            ])(
                "returns a state failure when the organization membership limit is reached (%s)",
                async (code) => {
                    // Arrange
                    addMemberApi.mockRejectedValue(apiError({ code }));

                    // Act
                    const result =
                        await organizationService.addOrganizationMember({
                            organizationId,
                            role,
                            userId,
                        });

                    // Assert
                    expect(result).toEqual({
                        isSuccess: false,
                        error: {
                            kind: failureKind.state,
                            messageKeyword:
                                str.core.invitations.errors
                                    .membershipLimitReached,
                        },
                    });
                },
            );

            it("returns a not found failure when the organization does not exist", async () => {
                // Arrange
                addMemberApi.mockRejectedValue(
                    apiError({ code: "ORGANIZATION_NOT_FOUND" }),
                );

                // Act
                const result = await organizationService.addOrganizationMember({
                    organizationId,
                    role,
                    userId,
                });

                // Assert
                expect(result).toEqual({
                    isSuccess: false,
                    error: {
                        kind: failureKind.notFound,
                        messageKeyword:
                            str.core.invitations.errors.organizationUnavailable,
                    },
                });
            });

            it("propagates an error that is not a known membership outcome", async () => {
                // Arrange
                const unexpectedError = apiError({ status: 500, code: "BOOM" });
                addMemberApi.mockRejectedValue(unexpectedError);

                // Act
                const responsePromise =
                    organizationService.addOrganizationMember({
                        organizationId,
                        role,
                        userId,
                    });

                // Assert
                await expect(responsePromise).rejects.toBe(unexpectedError);
            });

            it("propagates an error for a role value that is not a known role", async () => {
                // Arrange
                const unknownRole = "not_a_role";

                // Act
                const responsePromise =
                    organizationService.addOrganizationMember({
                        organizationId,
                        role: unknownRole,
                        userId,
                    });

                // Assert
                await expect(responsePromise).rejects.toThrow(
                    `Unknown organization role value: ${unknownRole}`,
                );
                expect(addMemberApi).not.toHaveBeenCalled();
            });
        });
    });

    describe("setActiveOrganization", () => {
        describe("success", () => {
            it("sets the active organization after confirming it is not blocked", async () => {
                // Arrange
                setActiveOrganizationApi.mockResolvedValue({});

                // Act
                const result = await organizationService.setActiveOrganization({
                    organizationId,
                    requestHeaders,
                });

                // Assert
                expect(requireNotBlockedOrganization).toHaveBeenCalledWith(
                    organizationId,
                );
                expect(setActiveOrganizationApi).toHaveBeenCalledWith({
                    body: { organizationId },
                    headers: requestHeaders,
                });
                expect(result).toEqual(success());
            });
        });

        describe("failure", () => {
            it("returns a not found failure when the organization does not exist", async () => {
                // Arrange
                setActiveOrganizationApi.mockRejectedValue(
                    apiError({ code: "Organization not found" }),
                );

                // Act
                const result = await organizationService.setActiveOrganization({
                    organizationId,
                });

                // Assert
                expect(result).toEqual({
                    isSuccess: false,
                    error: {
                        kind: failureKind.notFound,
                        messageKeyword:
                            str.core.invitations.errors.organizationUnavailable,
                    },
                });
            });

            it("returns a state failure asking to authenticate when the request is unauthorized", async () => {
                // Arrange
                setActiveOrganizationApi.mockRejectedValue(
                    apiError({ status: 401 }),
                );

                // Act
                const result = await organizationService.setActiveOrganization({
                    organizationId,
                });

                // Assert
                expect(result).toEqual({
                    isSuccess: false,
                    error: {
                        kind: failureKind.state,
                        messageKeyword:
                            str.core.invitations.errors.authenticationRequired,
                    },
                });
            });

            it("returns a state failure for any other error", async () => {
                // Arrange
                setActiveOrganizationApi.mockRejectedValue(
                    apiError({ status: 500 }),
                );

                // Act
                const result = await organizationService.setActiveOrganization({
                    organizationId,
                });

                // Assert
                expect(result).toEqual({
                    isSuccess: false,
                    error: {
                        kind: failureKind.state,
                        messageKeyword:
                            str.core.invitations.errors
                                .activeOrganizationSelectionFailed,
                    },
                });
            });
        });
    });
});
