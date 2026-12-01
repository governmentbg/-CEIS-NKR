import { beforeEach, describe, expect, it, vi } from "vitest";

const { countMock, findManyMock, findUniqueMock } = vi.hoisted(() => ({
    countMock: vi.fn(),
    findManyMock: vi.fn(),
    findUniqueMock: vi.fn(),
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        getDatabaseClient: () => ({
            concedent: {
                count: countMock,
                findMany: findManyMock,
                findUnique: findUniqueMock,
            },
        }),
    }),
);

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { organizationStatus } from "@/building-blocks/domain/organization-status";
import { ConcedentContactDetailsType } from "../../../domain/concedent-contact-details-type";
import { concedentReadOnlyRepository } from "../../concedent-read-only-repository";

const concedentId = "11111111-1111-7111-8111-111111111111";
const organizationId = "22222222-2222-7222-8222-222222222222";
const createdAt = new Date("2026-01-10T00:00:00.000Z");

const listRow = {
    id: concedentId,
    organizationId,
    concedentName: "Община Тестова",
    organizationName: "Община Тестова",
    concedentType: ConcedentType.Municipal,
    createdAt,
    nameHistory: null,
    organization: {
        status: organizationStatus.active,
        nameHistory: null,
        createdAt,
    },
};

const baseQuery = {
    page: 1,
    pageSize: 20,
    sortBy: "concedentName",
    order: "asc",
} as never;

beforeEach(() => {
    countMock.mockReset();
    findManyMock.mockReset();
    findUniqueMock.mockReset();
    countMock.mockResolvedValue(1);
    findManyMock.mockResolvedValue([listRow]);
});

describe("concedentReadOnlyRepository", () => {
    describe("findById", () => {
        describe("success", () => {
            it("returns the read model of an existing concedent", async () => {
                // Arrange
                findUniqueMock.mockResolvedValue({
                    id: concedentId,
                    organizationId,
                    concedentType: ConcedentType.State,
                    organizationName: "Държава",
                    concedentName: "Министерство",
                });

                // Act
                const concedent =
                    await concedentReadOnlyRepository.findById(concedentId);

                // Assert
                expect(findUniqueMock).toHaveBeenCalledWith(
                    expect.objectContaining({ where: { id: concedentId } }),
                );
                expect(concedent).toEqual(
                    expect.objectContaining({
                        id: concedentId,
                        organizationId,
                        concedentType: ConcedentType.State,
                        organizationName: "Държава",
                        concedentName: "Министерство",
                    }),
                );
            });

            it("returns null for a concedent that does not exist", async () => {
                // Arrange
                findUniqueMock.mockResolvedValue(null);

                // Act
                const concedent =
                    await concedentReadOnlyRepository.findById(concedentId);

                // Assert
                expect(concedent).toBeNull();
            });
        });
    });

    describe("findProfileByOrganizationId", () => {
        describe("success", () => {
            it("reports no service contact for a concedent that has only its own contact details", async () => {
                // Arrange
                findUniqueMock.mockResolvedValue({
                    id: concedentId,
                    organizationId,
                    concedentType: ConcedentType.Municipal,
                    organizationName: "Община Тестова",
                    concedentName: "Община Тестова",
                    nameHistory: null,
                    createdAt,
                    contactDetails: [
                        {
                            type: ConcedentContactDetailsType.Concedent,
                            email: "office@example.com",
                        },
                    ],
                    organization: { nameHistory: null, createdAt },
                });

                // Act
                const profile =
                    await concedentReadOnlyRepository.findProfileByOrganizationId(
                        organizationId,
                    );

                // Assert
                expect(profile?.serviceContact).toBeNull();
            });
        });
    });

    describe("findAll", () => {
        describe("success", () => {
            it("lists every concedent without a filter when none is applied", async () => {
                // Act
                await concedentReadOnlyRepository.findAll(baseQuery);

                // Assert
                expect(countMock).toHaveBeenCalledWith({ where: {} });
                expect(findManyMock).toHaveBeenCalledWith(
                    expect.objectContaining({ where: {} }),
                );
            });

            it("intersects the search, type and status filters", async () => {
                // Arrange
                const query = {
                    ...(baseQuery as object),
                    search: "Тест",
                    types: [ConcedentType.Municipal],
                    statuses: [organizationStatus.active],
                } as never;

                // Act
                await concedentReadOnlyRepository.findAll(query);

                // Assert
                expect(countMock).toHaveBeenCalledWith({
                    where: {
                        AND: [
                            {
                                OR: [
                                    {
                                        concedentName: expect.objectContaining({
                                            contains: "Тест",
                                        }),
                                    },
                                    {
                                        organizationName:
                                            expect.objectContaining({
                                                contains: "Тест",
                                            }),
                                    },
                                ],
                            },
                            {
                                concedentType: {
                                    in: [ConcedentType.Municipal],
                                },
                            },
                            {
                                organization: {
                                    status: { in: [organizationStatus.active] },
                                },
                            },
                        ],
                    },
                });
            });

            it.each([
                ["concedentName", { concedentName: "asc" }],
                ["organizationName", { organizationName: "asc" }],
                ["concedentType", { concedentType: "asc" }],
                ["createdAt", { createdAt: "asc" }],
            ])("orders the list by %s", async (sortBy, expectedOrder) => {
                // Arrange
                const query = { ...(baseQuery as object), sortBy } as never;

                // Act
                await concedentReadOnlyRepository.findAll(query);

                // Assert
                expect(findManyMock).toHaveBeenCalledWith(
                    expect.objectContaining({
                        orderBy: [expectedOrder, { id: "asc" }],
                    }),
                );
            });

            it("maps each concedent row to a list item with its status and name histories", async () => {
                // Act
                const page =
                    await concedentReadOnlyRepository.findAll(baseQuery);

                // Assert
                expect(page.items).toHaveLength(1);
                expect(page.items[0]).toEqual(
                    expect.objectContaining({
                        id: concedentId,
                        organizationId,
                        concedentName: "Община Тестова",
                        organizationStatus: organizationStatus.active,
                        createdAt,
                    }),
                );
            });
        });
    });
});
