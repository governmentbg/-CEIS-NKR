import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";

import { parseApplicationLogQuery } from "../../application/parse-application-log-query";
import {
    applicationLogSearchScope,
    defaultApplicationLogPageSize,
    defaultApplicationLogSearchScope,
} from "../../domain/application-log-search";

describe("parseApplicationLogQuery", () => {
    describe("success", () => {
        it("falls back to the defaults when no parameter is present", () => {
            // Arrange
            const searchParams = {};

            // Act
            const query = parseApplicationLogQuery(searchParams);

            // Assert
            expect(query).toMatchObject({
                page: 1,
                pageSize: defaultApplicationLogPageSize,
                order: "asc",
                searchScope: defaultApplicationLogSearchScope,
            });
            expect(query.sortBy).toBeUndefined();
            expect(query.moduleType).toBeUndefined();
            expect(query.operationType).toBeUndefined();
            expect(query.createdFrom).toBeUndefined();
            expect(query.createdTo).toBeUndefined();
        });

        it("keeps a whitelisted page size, sort column, scope, module and action", () => {
            // Arrange
            const searchParams = {
                size: "50",
                sort: "createdAt",
                dir: "desc",
                scope: applicationLogSearchScope.ipAddress,
                module: applicationLogModuleType.procedure,
                action: applicationLogOperationType.createProcedure,
            };

            // Act
            const query = parseApplicationLogQuery(searchParams);

            // Assert
            expect(query).toMatchObject({
                pageSize: 50,
                sortBy: "createdAt",
                order: "desc",
                searchScope: applicationLogSearchScope.ipAddress,
                moduleType: applicationLogModuleType.procedure,
                operationType: applicationLogOperationType.createProcedure,
            });
        });

        it("drops a page size, sort column, scope, module and action the whitelists do not contain", () => {
            // Arrange
            const searchParams = {
                size: "5000",
                sort: "context",
                scope: "password",
                module: "Payroll",
                action: "DropDatabase",
            };

            // Act
            const query = parseApplicationLogQuery(searchParams);

            // Assert
            expect(query.pageSize).toBe(defaultApplicationLogPageSize);
            expect(query.sortBy).toBeUndefined();
            expect(query.searchScope).toBe(defaultApplicationLogSearchScope);
            expect(query.moduleType).toBeUndefined();
            expect(query.operationType).toBeUndefined();
        });

        it("resolves a day range to its first and last instant in registry time", () => {
            // Arrange
            const searchParams = { from: "2026-07-10", to: "2026-08-10" };

            // Act
            const query = parseApplicationLogQuery(searchParams);

            // Assert
            // Bulgaria is UTC+3 in July and August, so the local day starts at
            // 21:00 UTC on the previous day and ends at 20:59:59.999 UTC.
            expect(query.createdFrom?.toISOString()).toBe(
                "2026-07-09T21:00:00.000Z",
            );
            expect(query.createdTo?.toISOString()).toBe(
                "2026-08-10T20:59:59.999Z",
            );
        });

        it("drops a date that is not a real calendar day", () => {
            // Arrange
            const searchParams = { from: "2026-02-31", to: "10.08.2026" };

            // Act
            const query = parseApplicationLogQuery(searchParams);

            // Assert
            expect(query.createdFrom).toBeUndefined();
            expect(query.createdTo).toBeUndefined();
        });

        it("ignores a search term shorter than the shared minimum", () => {
            // Arrange
            const searchParams = { search: "a" };

            // Act
            const query = parseApplicationLogQuery(searchParams);

            // Assert
            expect(query.search).toBeUndefined();
        });
    });
});
