import { beforeEach, describe, expect, it, vi } from "vitest";

const { databaseClientMock } = vi.hoisted(() => ({
    databaseClientMock: {
        $queryRaw: vi.fn(),
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => databaseClientMock,
}));

import { Prisma } from "@/generated/prisma/client";
import { applicationLogReadOnlyRepository } from "../../infrastructure/application-log-read-only-repository";

type ApplicationLogListQuery = Parameters<
    typeof applicationLogReadOnlyRepository.findAllForExport
>[0];

const createdByUserId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const entryId = "019ee082-1de6-7000-a92b-01af505a2bb7";
const exportLimit = 500;

function buildQuery(
    overrides: Partial<ApplicationLogListQuery> = {},
): ApplicationLogListQuery {
    return {
        page: 1,
        pageSize: 20,
        order: "asc",
        searchScope: "user",
        ...overrides,
    };
}

function buildRow(overrides: Record<string, unknown> = {}) {
    return {
        id: entryId,
        moduleType: "concession",
        operationType: "createConcession",
        createdByUserId,
        createdAt: new Date("2026-07-11T09:00:00.000Z"),
        context: null,
        ipAddress: null,
        firstName: null,
        middleName: null,
        lastName: null,
        email: null,
        ...overrides,
    };
}

function renderedStatement(callIndex = 0): string {
    const [strings, ...values] = databaseClientMock.$queryRaw.mock.calls[
        callIndex
    ] as [TemplateStringsArray, ...unknown[]];

    return Prisma.sql(strings, ...values).sql;
}

beforeEach(() => {
    vi.clearAllMocks();
    databaseClientMock.$queryRaw.mockResolvedValue([]);
});

describe("applicationLogReadOnlyRepository.findAllForExport", () => {
    describe("success", () => {
        it.each([
            ["name", "asc", 'u."firstName" ASC, u."lastName" ASC, l."id" ASC'],
            ["email", "desc", 'u."email" DESC, l."id" DESC'],
            ["ipAddress", "desc", 'l."ipAddress" DESC, l."id" DESC'],
        ] as const)(
            "orders the export by the %s column when asked to sort by it",
            async (sortBy, order, expectedOrder) => {
                // Arrange
                const query = buildQuery({ sortBy, order });

                // Act
                await applicationLogReadOnlyRepository.findAllForExport(
                    query,
                    exportLimit,
                );

                // Assert
                expect(renderedStatement()).toContain(
                    `ORDER BY ${expectedOrder}`,
                );
            },
        );

        it("applies no filter and no ordering override when the query carries neither", async () => {
            // Arrange
            const query = buildQuery();

            // Act
            await applicationLogReadOnlyRepository.findAllForExport(
                query,
                exportLimit,
            );

            // Assert
            const statement = renderedStatement();
            expect(statement).not.toContain("WHERE");
            expect(statement).toContain(
                `ORDER BY l."createdAt" DESC, l."id" DESC`,
            );
        });

        it("maps a row without any name parts to no user name", async () => {
            // Arrange
            databaseClientMock.$queryRaw.mockResolvedValue([buildRow()]);

            // Act
            const items =
                await applicationLogReadOnlyRepository.findAllForExport(
                    buildQuery(),
                    exportLimit,
                );

            // Assert
            expect(items).toEqual([
                expect.objectContaining({
                    id: entryId,
                    createdByUserId,
                    createdByUserName: null,
                    createdByUserEmail: null,
                }),
            ]);
        });

        it("joins the actor's name parts with spaces, skipping absent ones", async () => {
            // Arrange
            databaseClientMock.$queryRaw.mockResolvedValue([
                buildRow({
                    firstName: "Иван",
                    middleName: null,
                    lastName: "Петров",
                    email: "ivan@example.test",
                }),
            ]);

            // Act
            const items =
                await applicationLogReadOnlyRepository.findAllForExport(
                    buildQuery(),
                    exportLimit,
                );

            // Assert
            expect(items[0].createdByUserName).toBe("Иван Петров");
            expect(items[0].createdByUserEmail).toBe("ivan@example.test");
        });

        it("keeps a context that is not an object as no context", async () => {
            // Arrange
            databaseClientMock.$queryRaw.mockResolvedValue([
                buildRow({ context: ["not", "an", "object"] }),
            ]);

            // Act
            const items =
                await applicationLogReadOnlyRepository.findAllForExport(
                    buildQuery(),
                    exportLimit,
                );

            // Assert
            expect(items[0].context).toBeNull();
        });
    });
});

describe("applicationLogReadOnlyRepository.findAll", () => {
    describe("success", () => {
        it("reports zero matching entries when the count query returns no row", async () => {
            // Arrange
            databaseClientMock.$queryRaw.mockResolvedValue([]);

            // Act
            const page = await applicationLogReadOnlyRepository.findAll(
                buildQuery(),
            );

            // Assert
            expect(page.total).toBe(0);
            expect(page.items).toEqual([]);
        });
    });
});
