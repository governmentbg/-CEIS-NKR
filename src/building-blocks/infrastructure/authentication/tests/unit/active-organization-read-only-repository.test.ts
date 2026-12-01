import { beforeEach, describe, expect, it, vi } from "vitest";

import { organizationStatus } from "../../../../domain/organization-status";
import { activeOrganizationReadOnlyRepository } from "../../active-organization-read-only-repository";

const findUniqueMock = vi.fn();

vi.mock("../../../database", () => ({
    getDatabaseClient: () => ({
        organization: {
            findUnique: findUniqueMock,
        },
    }),
}));

const organizationId = "33333333-3333-7333-8333-333333333333";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("activeOrganizationReadOnlyRepository", () => {
    describe("success", () => {
        it("returns the organization type of an existing organization", async () => {
            // Arrange
            findUniqueMock.mockResolvedValue({ organizationType: "state" });

            // Act
            const result =
                await activeOrganizationReadOnlyRepository.findOrganizationTypeById(
                    organizationId,
                );

            // Assert
            expect(findUniqueMock).toHaveBeenCalledWith({
                select: { organizationType: true },
                where: { id: organizationId },
            });
            expect(result).toBe("state");
        });

        it("returns null for an organization type when the organization does not exist", async () => {
            // Arrange
            findUniqueMock.mockResolvedValue(null);

            // Act
            const result =
                await activeOrganizationReadOnlyRepository.findOrganizationTypeById(
                    organizationId,
                );

            // Assert
            expect(result).toBeNull();
        });

        it("returns the status of an existing organization", async () => {
            // Arrange
            const status = organizationStatus.active;
            findUniqueMock.mockResolvedValue({ status });

            // Act
            const result =
                await activeOrganizationReadOnlyRepository.findOrganizationStatusById(
                    organizationId,
                );

            // Assert
            expect(findUniqueMock).toHaveBeenCalledWith({
                select: { status: true },
                where: { id: organizationId },
            });
            expect(result).toBe(status);
        });

        it("returns null for an organization status when the organization does not exist", async () => {
            // Arrange
            findUniqueMock.mockResolvedValue(null);

            // Act
            const result =
                await activeOrganizationReadOnlyRepository.findOrganizationStatusById(
                    organizationId,
                );

            // Assert
            expect(result).toBeNull();
        });
    });
});
