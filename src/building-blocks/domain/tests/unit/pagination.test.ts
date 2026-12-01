import { describe, expect, it, vi } from "vitest";

import {
    buildListTableProps,
    type ListQueryParams,
    listQueryToSearchParams,
    type OrderByMap,
    paginate,
    resolveOrderBy,
    runPaginatedQuery,
    toSingleValueSearchParams,
} from "../../pagination";

describe("resolveOrderBy", () => {
    const map: OrderByMap<
        "name" | "createdAt",
        { column: string; dir: string }
    > = {
        name: (order) => ({ column: "name", dir: order }),
        createdAt: (order) => ({ column: "createdAt", dir: order }),
    };
    const fallback = { column: "createdAt", dir: "asc" };

    describe("success", () => {
        it("maps the selected column with the requested direction", () => {
            // Arrange
            const sortBy = "name";
            const order = "desc";

            // Act
            const result = resolveOrderBy(map, fallback, sortBy, order);

            // Assert
            expect(result).toEqual({ column: sortBy, dir: order });
        });

        it("returns the fallback when no column is selected", () => {
            // Arrange
            const sortBy = undefined;
            const order = "asc";

            // Act
            const result = resolveOrderBy(map, fallback, sortBy, order);

            // Assert
            expect(result).toBe(fallback);
        });
    });
});

describe("runPaginatedQuery", () => {
    describe("success", () => {
        it("clamps the page against the total and fetches with the clamped offset", async () => {
            // Arrange
            const total = 25;
            const pageSize = 10;
            const requestedPage = 999;
            const lastPage = 3;
            const items = [
                { id: "a" },
                { id: "b" },
                { id: "c" },
                { id: "d" },
                { id: "e" },
            ];
            const countMatching = vi.fn().mockResolvedValue(total);
            const fetchPage = vi.fn().mockResolvedValue(items);

            // Act
            const result = await runPaginatedQuery(
                { page: requestedPage, pageSize },
                { countMatching, fetchPage },
            );

            // Assert
            expect(fetchPage).toHaveBeenCalledWith(
                (lastPage - 1) * pageSize,
                pageSize,
            );
            expect(result).toEqual({
                items,
                total,
                page: lastPage,
                pageSize,
                totalPages: lastPage,
            });
        });

        it("counts before fetching so the page offset reflects the real total", async () => {
            // Arrange
            const order: string[] = [];
            const countMatching = vi.fn(async () => {
                order.push("count");
                return 5;
            });
            const fetchPage = vi.fn(async () => {
                order.push("fetch");
                return [];
            });

            // Act
            await runPaginatedQuery(
                { page: 1, pageSize: 10 },
                { countMatching, fetchPage },
            );

            // Assert
            expect(order).toEqual(["count", "fetch"]);
        });
    });
});

describe("paginate", () => {
    describe("success", () => {
        it("computes page bounds for a page within range", () => {
            // Arrange
            const total = 25;
            const page = 2;
            const pageSize = 10;

            // Act
            const result = paginate(total, page, pageSize);

            // Assert
            expect(result).toEqual({
                totalPages: 3,
                currentPage: page,
                skip: (page - 1) * pageSize,
                take: pageSize,
            });
        });

        it("clamps a page past the end onto the last page", () => {
            // Arrange
            const total = 25;
            const requestedPage = 999;
            const pageSize = 10;
            const lastPage = 3;

            // Act
            const result = paginate(total, requestedPage, pageSize);

            // Assert
            expect(result).toEqual({
                totalPages: lastPage,
                currentPage: lastPage,
                skip: (lastPage - 1) * pageSize,
                take: pageSize,
            });
        });

        it("reports one page and a zero offset for an empty result set", () => {
            // Arrange
            const total = 0;
            const page = 1;
            const pageSize = 10;

            // Act
            const result = paginate(total, page, pageSize);

            // Assert
            expect(result).toEqual({
                totalPages: 1,
                currentPage: 1,
                skip: 0,
                take: pageSize,
            });
        });
    });
});

describe("listQueryToSearchParams", () => {
    describe("success", () => {
        it("emits the clamped page, sort, direction, and search from the query", () => {
            // Arrange
            const query: ListQueryParams<"name"> = {
                page: 999,
                pageSize: 10,
                sortBy: "name",
                order: "desc",
                search: "marina",
            };
            const clampedPage = 4;

            // Act
            const result = listQueryToSearchParams(query, clampedPage);

            // Assert
            expect(result).toEqual({
                page: String(clampedPage),
                sort: "name",
                dir: "desc",
                search: "marina",
            });
        });

        it("omits the page parameter on the first page", () => {
            // Arrange
            const query: ListQueryParams<"name"> = {
                page: 1,
                pageSize: 10,
                order: "asc",
                search: "marina",
            };

            // Act
            const result = listQueryToSearchParams(query, 1);

            // Assert
            expect(result).toEqual({ search: "marina" });
        });

        it("omits sort, direction, and search when the query carries none", () => {
            // Arrange
            const query: ListQueryParams<"name"> = {
                page: 1,
                pageSize: 10,
                order: "asc",
            };

            // Act
            const result = listQueryToSearchParams(query, 1);

            // Assert
            expect(result).toEqual({});
        });

        it("honors custom parameter names", () => {
            // Arrange
            const query: ListQueryParams<"name"> = {
                page: 3,
                pageSize: 10,
                sortBy: "name",
                order: "asc",
            };
            const clampedPage = 3;

            // Act
            const result = listQueryToSearchParams(query, clampedPage, {
                pageParam: "p",
                sortParam: "orderBy",
                dirParam: "direction",
            });

            // Assert
            expect(result).toEqual({
                p: String(clampedPage),
                orderBy: "name",
                direction: "asc",
            });
        });
    });
});

describe("toSingleValueSearchParams", () => {
    describe("success", () => {
        it("keeps the first value of a repeated parameter and passes scalar and missing values through", () => {
            // Arrange
            const searchParams = {
                page: ["2", "3"],
                search: "marina",
                sort: undefined,
            };

            // Act
            const result = toSingleValueSearchParams(searchParams);

            // Assert
            expect(result).toEqual({
                page: "2",
                search: "marina",
                sort: undefined,
            });
        });
    });
});

describe("buildListTableProps", () => {
    describe("success", () => {
        it("derives the pagination and sorting link state from the validated query and the clamped page", () => {
            // Arrange
            const query: ListQueryParams<"name"> = {
                page: 999,
                pageSize: 10,
                sortBy: "name",
                order: "desc",
                search: "marina",
            };
            const result = { page: 4, totalPages: 7 };
            const expectedSearchParams = {
                page: "4",
                sort: "name",
                dir: "desc",
                search: "marina",
            };

            // Act
            const props = buildListTableProps(query, result);

            // Assert
            expect(props).toEqual({
                pagination: {
                    page: 4,
                    totalPages: 7,
                    searchParams: expectedSearchParams,
                },
                sorting: {
                    sort: "name",
                    dir: "desc",
                    searchParams: expectedSearchParams,
                },
            });
        });
    });
});
