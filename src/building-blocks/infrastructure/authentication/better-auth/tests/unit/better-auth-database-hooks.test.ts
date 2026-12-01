import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
    "../../../../../application-log/application/application-log-service",
    () => ({
        applicationLogService: {
            log: vi.fn(),
        },
    }),
);
vi.mock("../../../../http", () => ({
    getRequestIpAddress: vi.fn(),
}));
vi.mock("../../../active-organization-read-only-repository", () => ({
    activeOrganizationReadOnlyRepository: {
        findInitialActiveOrganization: vi.fn(),
        findOrganizationTypeById: vi.fn(),
    },
}));

import { applicationLogService } from "../../../../../application-log/application/application-log-service";
import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "../../../../../application-log/domain/application-log-entry";
import { getRequestIpAddress } from "../../../../http";
import { activeOrganizationReadOnlyRepository } from "../../../active-organization-read-only-repository";
import { databaseHooks } from "../../better-auth-database-hooks";

const logMock = vi.mocked(applicationLogService.log);
const getRequestIpAddressMock = vi.mocked(getRequestIpAddress);
const findOrganizationTypeByIdMock = vi.mocked(
    activeOrganizationReadOnlyRepository.findOrganizationTypeById,
);

const userId = "11111111-1111-7111-8111-111111111111";

function createSession(ipAddress: string) {
    const createdAt = new Date("2026-10-02T10:00:00.000Z");

    return {
        id: "22222222-2222-7222-8222-222222222222",
        userId,
        token: "session-token",
        createdAt,
        updatedAt: createdAt,
        expiresAt: new Date(createdAt.getTime() + 60_000),
        ipAddress,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("databaseHooks.session.create.after", () => {
    describe("success", () => {
        it("logs the sign-in with the address resolved from the current request rather than the session's", async () => {
            // Arrange
            const requestIpAddress = "203.0.113.5";
            const sessionIpAddress = "2001:0db8:0000:0000:0000:0000:0000:0000";
            getRequestIpAddressMock.mockResolvedValue(requestIpAddress);
            const session = createSession(sessionIpAddress);

            // Act
            await databaseHooks.session.create.after(session);

            // Assert
            expect(logMock).toHaveBeenCalledTimes(1);
            expect(logMock).toHaveBeenCalledWith({
                moduleType: applicationLogModuleType.user,
                operationType: applicationLogOperationType.logIn,
                createdByUserId: session.userId,
                ipAddress: requestIpAddress,
            });
        });
    });
});

describe("databaseHooks.session.update.before", () => {
    describe("success", () => {
        it("leaves an update that does not touch the active organization unchanged", async () => {
            // Arrange
            const update = { expiresAt: new Date("2026-10-03T10:00:00.000Z") };

            // Act
            const result = await databaseHooks.session.update.before(update);

            // Assert
            expect(result).toBeUndefined();
            expect(findOrganizationTypeByIdMock).not.toHaveBeenCalled();
        });
    });
});
