import { beforeEach, describe, expect, it, vi } from "vitest";

import { usersReadOnlyRepository } from "../../infrastructure/users-read-only-repository";

const mocks = vi.hoisted(() => ({
    count: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    containsInsensitive: (value: string) => ({
        contains: value,
        mode: "insensitive",
    }),
    getDatabaseClient: () => ({
        user: {
            count: mocks.count,
            findMany: mocks.findMany,
            findUnique: mocks.findUnique,
        },
    }),
}));

const createdAt = new Date("2026-01-15T09:00:00.000Z");
const bannedAt = new Date("2026-03-02T10:30:00.000Z");

const userRow = {
    id: "11111111-1111-7111-8111-111111111111",
    firstName: "Ivan",
    lastName: "Ivanov",
    email: "ivan@example.test",
    createdAt,
    banned: true,
    bannedAt,
    employees: [
        { organization: { name: "Ministry of Regional Development" } },
        { organization: { name: "Sofia Municipality" } },
    ],
};

const listQuery = {
    page: 1,
    pageSize: 10,
    order: "asc" as const,
};

beforeEach(() => {
    vi.clearAllMocks();
    mocks.count.mockResolvedValue(1);
    mocks.findMany.mockResolvedValue([userRow]);
});

describe("usersReadOnlyRepository.findAll", () => {
    describe("success", () => {
        it("lists the users with their organization names and the total count", async () => {
            // Arrange
            const query = { ...listQuery };

            // Act
            const result = await usersReadOnlyRepository.findAll(query);

            // Assert
            expect(result).toEqual({
                items: [
                    {
                        id: userRow.id,
                        firstName: userRow.firstName,
                        lastName: userRow.lastName,
                        email: userRow.email,
                        organizationNames: [
                            "Ministry of Regional Development",
                            "Sofia Municipality",
                        ],
                        createdAt,
                        banned: true,
                        bannedAt,
                    },
                ],
                total: 1,
                page: 1,
                pageSize: 10,
                totalPages: 1,
            });
        });

        it("returns an absent first and last name as null", async () => {
            // Arrange
            mocks.findMany.mockResolvedValue([
                { ...userRow, firstName: null, lastName: null },
            ]);

            // Act
            const result = await usersReadOnlyRepository.findAll(listQuery);

            // Assert
            expect(result.items[0].firstName).toBeNull();
            expect(result.items[0].lastName).toBeNull();
        });

        it("orders the users by creation date ascending when no column is requested", async () => {
            // Arrange
            const query = { ...listQuery };

            // Act
            await usersReadOnlyRepository.findAll(query);

            // Assert
            expect(mocks.findMany).toHaveBeenCalledWith(
                expect.objectContaining({ orderBy: { createdAt: "asc" } }),
            );
        });

        it.each([
            ["name", { firstName: "desc" }],
            ["email", { email: "desc" }],
            ["createdAt", { createdAt: "desc" }],
            ["status", { banned: "desc" }],
            ["bannedAt", { bannedAt: "desc" }],
        ] as const)(
            "orders the users by %s in the requested direction",
            async (sortBy, expectedOrderBy) => {
                // Arrange
                const query = { ...listQuery, order: "desc" as const, sortBy };

                // Act
                await usersReadOnlyRepository.findAll(query);

                // Assert
                expect(mocks.findMany).toHaveBeenCalledWith(
                    expect.objectContaining({ orderBy: expectedOrderBy }),
                );
            },
        );

        it("matches the search term against the name, email and organization name", async () => {
            // Arrange
            const search = "sofia";
            const query = { ...listQuery, search };
            const expectedWhere = {
                OR: [
                    { firstName: { contains: search, mode: "insensitive" } },
                    { lastName: { contains: search, mode: "insensitive" } },
                    { email: { contains: search, mode: "insensitive" } },
                    {
                        employees: {
                            some: {
                                organization: {
                                    name: {
                                        contains: search,
                                        mode: "insensitive",
                                    },
                                },
                            },
                        },
                    },
                ],
            };

            // Act
            await usersReadOnlyRepository.findAll(query);

            // Assert
            expect(mocks.count).toHaveBeenCalledWith({ where: expectedWhere });
            expect(mocks.findMany).toHaveBeenCalledWith(
                expect.objectContaining({ where: expectedWhere }),
            );
        });

        it("applies no filter when no search term is given", async () => {
            // Arrange
            const query = { ...listQuery };

            // Act
            await usersReadOnlyRepository.findAll(query);

            // Assert
            expect(mocks.count).toHaveBeenCalledWith({ where: {} });
        });
    });
});

describe("usersReadOnlyRepository.findImageDocumentId", () => {
    describe("success", () => {
        it("returns the image document id of the user", async () => {
            // Arrange
            const imageDocumentId = "33333333-3333-7333-8333-333333333333";
            mocks.findUnique.mockResolvedValue({ imageDocumentId });

            // Act
            const result = await usersReadOnlyRepository.findImageDocumentId(
                userRow.id,
            );

            // Assert
            expect(result).toBe(imageDocumentId);
            expect(mocks.findUnique).toHaveBeenCalledWith({
                select: { imageDocumentId: true },
                where: { id: userRow.id },
            });
        });

        it("returns null for a user that does not exist", async () => {
            // Arrange
            mocks.findUnique.mockResolvedValue(null);

            // Act
            const result = await usersReadOnlyRepository.findImageDocumentId(
                userRow.id,
            );

            // Assert
            expect(result).toBeNull();
        });
    });
});
