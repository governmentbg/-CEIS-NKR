import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    employeeCountMock,
    employeeFindFirstMock,
    employeeFindManyMock,
    invitationCountMock,
    invitationFindManyMock,
    invitationFindUniqueMock,
    organizationFindUniqueMock,
} = vi.hoisted(() => ({
    employeeCountMock: vi.fn(),
    employeeFindFirstMock: vi.fn(),
    employeeFindManyMock: vi.fn(),
    invitationCountMock: vi.fn(),
    invitationFindManyMock: vi.fn(),
    invitationFindUniqueMock: vi.fn(),
    organizationFindUniqueMock: vi.fn(),
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        getDatabaseClient: () => ({
            employee: {
                count: employeeCountMock,
                findFirst: employeeFindFirstMock,
                findMany: employeeFindManyMock,
            },
            invitation: {
                count: invitationCountMock,
                findMany: invitationFindManyMock,
                findUnique: invitationFindUniqueMock,
            },
            organization: {
                findUnique: organizationFindUniqueMock,
            },
        }),
    }),
);

import { OrganizationType } from "@/building-blocks/domain/organization-type";
import { organizationReadOnlyRepository } from "../../organization-read-only-repository";

const organizationId = "11111111-1111-7111-8111-111111111111";
const userId = "22222222-2222-7222-8222-222222222222";
const invitationId = "33333333-3333-7333-8333-333333333333";
const createdAt = new Date("2026-01-10T00:00:00.000Z");
const expiresAt = new Date("2026-02-10T00:00:00.000Z");

const employeeRow = {
    createdAt,
    id: "44444444-4444-7444-8444-444444444444",
    role: "organizationOfficer",
    status: "active",
    userId,
    user: {
        email: "officer@example.com",
        firstName: "Иван",
        lastName: "Петров",
    },
};

const pageQuery = (sortBy: string | undefined, search?: string) =>
    ({
        page: 1,
        pageSize: 20,
        order: "asc",
        sortBy,
        search,
    }) as never;

beforeEach(() => {
    vi.clearAllMocks();
    employeeCountMock.mockResolvedValue(1);
    employeeFindManyMock.mockResolvedValue([employeeRow]);
    invitationCountMock.mockResolvedValue(1);
    invitationFindManyMock.mockResolvedValue([]);
});

describe("organizationReadOnlyRepository", () => {
    describe("findEmployeesByOrganizationId", () => {
        describe("success", () => {
            it.each([
                ["name", { user: { firstName: "asc" } }],
                ["email", { user: { email: "asc" } }],
                ["createdAt", { createdAt: "asc" }],
            ])("orders the employees by %s", async (sortBy, expectedOrder) => {
                // Arrange
                const query = pageQuery(sortBy);

                // Act
                await organizationReadOnlyRepository.findEmployeesByOrganizationId(
                    organizationId,
                    query,
                );

                // Assert
                expect(employeeFindManyMock).toHaveBeenCalledWith(
                    expect.objectContaining({ orderBy: expectedOrder }),
                );
            });

            it("narrows the employees by the user's name or email when a search term is given", async () => {
                // Arrange
                const search = "Иван";

                // Act
                await organizationReadOnlyRepository.findEmployeesByOrganizationId(
                    organizationId,
                    pageQuery(undefined, search),
                );

                // Assert
                expect(employeeCountMock).toHaveBeenCalledWith({
                    where: {
                        organizationId,
                        user: {
                            OR: [
                                {
                                    email: expect.objectContaining({
                                        contains: search,
                                    }),
                                },
                                {
                                    firstName: expect.objectContaining({
                                        contains: search,
                                    }),
                                },
                                {
                                    lastName: expect.objectContaining({
                                        contains: search,
                                    }),
                                },
                            ],
                        },
                    },
                });
            });

            it("maps each employee row to a list item of the organization", async () => {
                // Arrange
                const query = pageQuery(undefined);

                // Act
                const page =
                    await organizationReadOnlyRepository.findEmployeesByOrganizationId(
                        organizationId,
                        query,
                    );

                // Assert
                expect(employeeCountMock).toHaveBeenCalledWith({
                    where: { organizationId },
                });
                expect(page.items).toEqual([
                    {
                        createdAt,
                        email: "officer@example.com",
                        firstName: "Иван",
                        id: employeeRow.id,
                        lastName: "Петров",
                        role: "organizationOfficer",
                        status: "active",
                        userId,
                    },
                ]);
            });
        });
    });

    describe("findPendingInvitationsByOrganizationId", () => {
        describe("success", () => {
            it.each([
                ["email", { email: "asc" }],
                ["createdAt", { createdAt: "asc" }],
                ["expiresAt", { expiresAt: "asc" }],
            ])(
                "orders the pending invitations by %s",
                async (sortBy, expectedOrder) => {
                    // Arrange
                    const query = pageQuery(sortBy);

                    // Act
                    await organizationReadOnlyRepository.findPendingInvitationsByOrganizationId(
                        organizationId,
                        query,
                    );

                    // Assert
                    expect(invitationFindManyMock).toHaveBeenCalledWith(
                        expect.objectContaining({ orderBy: expectedOrder }),
                    );
                },
            );

            it("narrows the pending invitations by the invitee's email when a search term is given", async () => {
                // Arrange
                const search = "officer";

                // Act
                await organizationReadOnlyRepository.findPendingInvitationsByOrganizationId(
                    organizationId,
                    pageQuery(undefined, search),
                );

                // Assert
                expect(invitationCountMock).toHaveBeenCalledWith({
                    where: expect.objectContaining({
                        organizationId,
                        status: "pending",
                        email: expect.objectContaining({ contains: search }),
                    }),
                });
            });

            it("leaves the pending invitations unfiltered by email when no search term is given", async () => {
                // Arrange
                const query = pageQuery(undefined);

                // Act
                await organizationReadOnlyRepository.findPendingInvitationsByOrganizationId(
                    organizationId,
                    query,
                );

                // Assert
                const where = invitationCountMock.mock.calls[0]?.[0]?.where;
                expect(where).not.toHaveProperty("email");
            });
        });
    });

    describe("findOrganizationTypeById", () => {
        describe("success", () => {
            it("returns null for an organization that does not exist", async () => {
                // Arrange
                organizationFindUniqueMock.mockResolvedValue(null);

                // Act
                const type =
                    await organizationReadOnlyRepository.findOrganizationTypeById(
                        organizationId,
                    );

                // Assert
                expect(type).toBeNull();
            });

            it("returns the type of an existing organization", async () => {
                // Arrange
                organizationFindUniqueMock.mockResolvedValue({
                    organizationType: OrganizationType.Concedent,
                });

                // Act
                const type =
                    await organizationReadOnlyRepository.findOrganizationTypeById(
                        organizationId,
                    );

                // Assert
                expect(type).toBe(OrganizationType.Concedent);
            });
        });

        describe("failure", () => {
            it("throws for an organization type the database returns that the domain does not know", async () => {
                // Arrange
                organizationFindUniqueMock.mockResolvedValue({
                    organizationType: "UNKNOWN_TYPE",
                });

                // Act
                const typing =
                    organizationReadOnlyRepository.findOrganizationTypeById(
                        organizationId,
                    );

                // Assert
                await expect(typing).rejects.toThrow(
                    "Unknown organization type returned by database: UNKNOWN_TYPE",
                );
            });
        });
    });

    describe("findOrganizationSwitcherOptionsByUserId", () => {
        describe("success", () => {
            it("lists the active organizations of the user with their types", async () => {
                // Arrange
                employeeFindManyMock.mockResolvedValue([
                    {
                        organization: {
                            id: organizationId,
                            name: "Община Тестова",
                            organizationType: OrganizationType.Concedent,
                        },
                    },
                ]);

                // Act
                const options =
                    await organizationReadOnlyRepository.findOrganizationSwitcherOptionsByUserId(
                        userId,
                    );

                // Assert
                expect(options).toEqual([
                    {
                        id: organizationId,
                        name: "Община Тестова",
                        organizationType: OrganizationType.Concedent,
                    },
                ]);
            });
        });
    });

    describe("findInvitationEmailDetailsById", () => {
        describe("success", () => {
            it("returns the invitee email and the inviting organization's name", async () => {
                // Arrange
                invitationFindUniqueMock.mockResolvedValue({
                    email: "officer@example.com",
                    id: invitationId,
                    organization: { name: "Община Тестова" },
                });

                // Act
                const details =
                    await organizationReadOnlyRepository.findInvitationEmailDetailsById(
                        invitationId,
                    );

                // Assert
                expect(details).toEqual({
                    email: "officer@example.com",
                    id: invitationId,
                    organizationName: "Община Тестова",
                });
            });

            it("returns null for an invitation that does not exist", async () => {
                // Arrange
                invitationFindUniqueMock.mockResolvedValue(null);

                // Act
                const details =
                    await organizationReadOnlyRepository.findInvitationEmailDetailsById(
                        invitationId,
                    );

                // Assert
                expect(details).toBeNull();
            });
        });
    });

    describe("findInvitationById", () => {
        describe("success", () => {
            it("returns the invitation with the name of its organization", async () => {
                // Arrange
                invitationFindUniqueMock.mockResolvedValue({
                    createdAt,
                    createdByUserId: userId,
                    email: "officer@example.com",
                    expiresAt,
                    id: invitationId,
                    inviterId: userId,
                    organization: { name: "Община Тестова" },
                    organizationId,
                    role: "organizationOfficer",
                    status: "pending",
                    updatedAt: createdAt,
                    updatedByUserId: userId,
                });

                // Act
                const details =
                    await organizationReadOnlyRepository.findInvitationById(
                        invitationId,
                    );

                // Assert
                expect(details?.organizationName).toBe("Община Тестова");
                expect(details?.invitation.id).toBe(invitationId);
                expect(details?.invitation.email).toBe("officer@example.com");
            });

            it("returns null for an invitation that does not exist", async () => {
                // Arrange
                invitationFindUniqueMock.mockResolvedValue(null);

                // Act
                const details =
                    await organizationReadOnlyRepository.findInvitationById(
                        invitationId,
                    );

                // Assert
                expect(details).toBeNull();
            });
        });
    });
});
