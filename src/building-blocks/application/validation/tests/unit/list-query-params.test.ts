import { describe, expect, it } from "vitest";

import { StringType } from "../../../../domain/string-type";
import { parseListQueryParams } from "../../list-query-params";

const sortableColumns = ["name", "createdAt"] as const;
const pageSize = 25;

describe("parseListQueryParams", () => {
    describe("success", () => {
        it("returns normalized values for valid query parameters", () => {
            // Arrange
            const page = "3";
            const sort = "name";
            const dir = "desc";
            const search = "  marina  ";

            // Act
            const result = parseListQueryParams({
                searchParams: { page, sort, dir, search },
                sortableColumns,
                pageSize,
            });

            // Assert
            expect(result).toEqual({
                page: Number(page),
                pageSize,
                sortBy: sort,
                order: dir,
                search: search.trim(),
            });
        });

        it("uses safe defaults for malformed query parameters", () => {
            // Arrange
            const page = "not-a-number";
            const sort = "role";
            const dir = "sideways";
            const search = "a";

            // Act
            const result = parseListQueryParams({
                searchParams: { page, sort, dir, search },
                sortableColumns,
                pageSize,
            });

            // Assert
            expect(result).toEqual({
                page: 1,
                pageSize,
                sortBy: undefined,
                order: "asc",
                search: undefined,
            });
        });

        it("supports custom parameter names", () => {
            // Arrange
            const pageParam = "p";
            const sortParam = "orderBy";
            const dirParam = "direction";
            const searchParam = "q";
            const page = "2";
            const sort = "createdAt";
            const dir = "asc";
            const search = "alex";

            // Act
            const result = parseListQueryParams({
                searchParams: {
                    [pageParam]: page,
                    [sortParam]: sort,
                    [dirParam]: dir,
                    [searchParam]: search,
                },
                sortableColumns,
                pageSize,
                pageParam,
                sortParam,
                dirParam,
                searchParam,
            });

            // Assert
            expect(result).toEqual({
                page: Number(page),
                pageSize,
                sortBy: sort,
                order: dir,
                search,
            });
        });

        it("truncates long search terms before returning them", () => {
            // Arrange
            const search = "x".repeat(StringType.Text50 + 1);

            // Act
            const result = parseListQueryParams({
                searchParams: { search },
                sortableColumns,
                pageSize,
            });

            // Assert
            expect(result.search).toBe(search.slice(0, StringType.Text50));
        });

        it("keeps the fixed page size when a size is requested without an allowed list", () => {
            // Arrange
            const size = "50";

            // Act
            const result = parseListQueryParams({
                searchParams: { size },
                sortableColumns,
                pageSize,
            });

            // Assert
            expect(result.pageSize).toBe(pageSize);
        });
    });
});
