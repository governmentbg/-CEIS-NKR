import { beforeEach, describe, expect, it, vi } from "vitest";

const { notFoundMock } = vi.hoisted(() => ({
    notFoundMock: vi.fn(() => {
        throw new Error("NEXT_NOT_FOUND");
    }),
}));

vi.mock("next/navigation", () => ({
    forbidden: vi.fn(() => {
        throw new Error("NEXT_FORBIDDEN");
    }),
    notFound: notFoundMock,
}));
vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/authorization")
        >()),
        authorizationService: {
            getRequiredCurrentActiveOrganization: vi.fn(),
            hasPermissions: vi.fn(),
        },
    }),
);
vi.mock("../../infrastructure/organization-read-only-repository", () => ({
    organizationReadOnlyRepository: {
        findOrganizationTypeById: vi.fn(),
    },
}));

import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { organizationReadOnlyRepository } from "../../infrastructure/organization-read-only-repository";
import { organizationAuthorizationService } from "../../organization-authorization-service";

const findOrganizationTypeMock = vi.mocked(
    organizationReadOnlyRepository.findOrganizationTypeById,
);
const getActiveOrganizationMock = vi.mocked(
    authorizationService.getRequiredCurrentActiveOrganization,
);

const organizationId = "11111111-1111-7111-8111-111111111111";

beforeEach(() => {
    vi.clearAllMocks();
    getActiveOrganizationMock.mockResolvedValue({
        id: "22222222-2222-7222-8222-222222222222",
        type: "concedent",
    } as never);
});

describe("organizationAuthorizationService", () => {
    describe("failure", () => {
        it("reports not-found for an organization that does not exist", async () => {
            // Arrange
            findOrganizationTypeMock.mockResolvedValue(null);

            // Act
            const check =
                organizationAuthorizationService.canManageEmployees(
                    organizationId,
                );

            // Assert
            await expect(check).rejects.toThrow("NEXT_NOT_FOUND");
            expect(notFoundMock).toHaveBeenCalledTimes(1);
        });
    });
});
