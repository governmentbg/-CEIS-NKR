import { beforeEach, describe, expect, it } from "vitest";

import { applicationLogOperationType } from "@/building-blocks/application-log";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import {
    getCurrentRequestHeaders,
    setCurrentRequestHeaders,
} from "@/tests/integration/context";
import { redirectMock } from "@/tests/integration/module-test-doubles";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import { uniqueIpAddress } from "@/tests/integration/unique-fixture-data";
import { signOut } from "../../application/sign-out.action";

beforeEach(() => {
    redirectMock.mockClear();
});

describe("signOut", () => {
    describe("success", () => {
        it("signs the current user out, logs the log-out with the request's client address and redirects to the login page", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemAdministrator();
            const clientIpAddress = uniqueIpAddress();
            const requestHeaders = new Headers(getCurrentRequestHeaders());
            requestHeaders.set("x-forwarded-for", clientIpAddress);
            setCurrentRequestHeaders(requestHeaders);
            expect(await authorizationService.isUserLoggedIn()).toBe(true);

            // Act
            await signOut();

            // Assert
            expect(redirectMock).toHaveBeenCalledWith("/login");
            expect(await authorizationService.isUserLoggedIn()).toBe(false);
            const logOutEntry =
                await applicationLogTestingRepository.findByOperationAndIpAddress(
                    {
                        operationType: applicationLogOperationType.logOut,
                        ipAddress: clientIpAddress,
                    },
                );
            expect(logOutEntry?.createdByUserId).toBe(userId);
        });
    });
});
