import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    applicationLogServiceLogMock,
    getCurrentSessionContextMock,
    getRequestIpAddressMock,
    headersMock,
    redirectMock,
    signOutCurrentUserMock,
} = vi.hoisted(() => ({
    applicationLogServiceLogMock: vi.fn(),
    getCurrentSessionContextMock: vi.fn(),
    getRequestIpAddressMock: vi.fn(),
    headersMock: vi.fn(),
    redirectMock: vi.fn(),
    signOutCurrentUserMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
    headers: headersMock,
}));

vi.mock("next/navigation", () => ({
    redirect: redirectMock,
}));

vi.mock("@/building-blocks/application-log", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/application-log")
    >()),
    applicationLogService: {
        log: applicationLogServiceLogMock,
    },
}));

vi.mock("@/building-blocks/infrastructure/authentication", () => ({
    authenticationService: {
        getCurrentSessionContext: getCurrentSessionContextMock,
        signOutCurrentUser: signOutCurrentUserMock,
    },
}));

vi.mock("@/building-blocks/infrastructure/http", () => ({
    getRequestIpAddress: getRequestIpAddressMock,
}));

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { signOut } from "../../application/sign-out.action";

const requestHeaders = new Headers();
const userId = "01970000-0000-7000-8000-000000000092";
const ipAddress = "203.0.113.9";

beforeEach(() => {
    vi.clearAllMocks();
    headersMock.mockResolvedValue(requestHeaders);
    getRequestIpAddressMock.mockResolvedValue(ipAddress);
    signOutCurrentUserMock.mockResolvedValue(undefined);
    applicationLogServiceLogMock.mockResolvedValue(undefined);
});

describe("signOut", () => {
    describe("success", () => {
        it("signs the current user out, logs the logout and redirects to the login page", async () => {
            // Arrange
            getCurrentSessionContextMock.mockResolvedValue({ userId });

            // Act
            await signOut();

            // Assert
            expect(signOutCurrentUserMock).toHaveBeenCalledWith(requestHeaders);
            expect(applicationLogServiceLogMock).toHaveBeenCalledWith({
                moduleType: applicationLogModuleType.user,
                operationType: applicationLogOperationType.logOut,
                createdByUserId: userId,
                ipAddress,
            });
            expect(redirectMock).toHaveBeenCalledWith("/login");
        });

        it("signs out without logging when there is no session to end", async () => {
            // Arrange
            getCurrentSessionContextMock.mockResolvedValue(null);

            // Act
            await signOut();

            // Assert
            expect(signOutCurrentUserMock).toHaveBeenCalledWith(requestHeaders);
            expect(applicationLogServiceLogMock).not.toHaveBeenCalled();
            expect(redirectMock).toHaveBeenCalledWith("/login");
        });
    });
});
