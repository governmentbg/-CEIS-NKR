import { beforeEach, describe, expect, it, vi } from "vitest";

const { createMock } = vi.hoisted(() => ({
    createMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => ({
        organization: {
            create: createMock,
        },
    }),
}));

import { OrganizationType } from "@/building-blocks/domain/organization-type";
import { Organization } from "../../domain/organization";
import { organizationRepository } from "../../infrastructure/organization-repository";

const organizationId = "11111111-1111-7111-8111-111111111111";
const metadata = { region: "Sofia" };

beforeEach(() => {
    createMock.mockReset();
    createMock.mockResolvedValue({});
});

describe("organizationRepository", () => {
    describe("create", () => {
        describe("success", () => {
            it("stores the organization metadata as serialised JSON", async () => {
                // Arrange
                const organization = new Organization({
                    id: organizationId,
                    name: "Община Тестова",
                    slug: "obshtina-testova",
                    metadata,
                    contactPersonEmail: "officer@example.com",
                    organizationType: OrganizationType.Concedent,
                    status: "active",
                    nameHistory: [],
                } as never);

                // Act
                await organizationRepository.create(organization);

                // Assert
                expect(createMock).toHaveBeenCalledWith({
                    data: expect.objectContaining({
                        id: organizationId,
                        metadata: JSON.stringify(metadata),
                    }),
                });
            });
        });
    });
});
