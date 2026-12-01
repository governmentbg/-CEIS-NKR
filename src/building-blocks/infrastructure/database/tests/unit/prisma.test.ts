import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@prisma/adapter-pg", () => ({
    PrismaPg: vi.fn(class {}),
}));
vi.mock("@/generated/prisma/client", () => ({
    PrismaClient: vi.fn(),
}));
vi.mock("../../audit-extension", () => ({
    createAuditExtension: vi.fn(() => "audit-extension"),
}));
vi.mock("../../audit-user-extension", () => ({
    createAuditUserExtension: vi.fn(() => "audit-user-extension"),
}));

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";
import { createAuditExtension } from "../../audit-extension";
import { createAuditUserExtension } from "../../audit-user-extension";
import { prisma } from "../../prisma";

const globalForPrisma = globalThis as unknown as {
    prisma?: unknown;
};

const connectionString = "postgresql://user:password@localhost:5432/registry";

beforeEach(() => {
    delete globalForPrisma.prisma;
    vi.clearAllMocks();
});

afterEach(() => {
    delete globalForPrisma.prisma;
    vi.unstubAllEnvs();
});

describe("prisma", () => {
    describe("success", () => {
        it("builds the client with the audit extensions and forwards property access to it", () => {
            // Arrange
            vi.stubEnv("DATABASE_URL", connectionString);
            const extendedClient = { account: { label: "account-model" } };
            const afterUserExtension = {
                $extends: vi.fn(() => extendedClient),
            };
            const baseClient = {
                $extends: vi.fn(() => afterUserExtension),
            };
            function createBaseClient() {
                return baseClient;
            }
            vi.mocked(PrismaClient).mockImplementation(
                createBaseClient as never,
            );

            // Act
            const account = prisma.account;

            // Assert
            expect(PrismaClient).toHaveBeenCalledWith(
                expect.objectContaining({ adapter: expect.anything() }),
            );
            expect(createAuditUserExtension).toHaveBeenCalledTimes(1);
            expect(createAuditExtension).toHaveBeenCalledWith(baseClient);
            expect(baseClient.$extends).toHaveBeenCalledWith(
                "audit-user-extension",
            );
            expect(afterUserExtension.$extends).toHaveBeenCalledWith(
                "audit-extension",
            );
            expect(account).toBe(extendedClient.account);
        });

        it("opens every database session in the UTC time zone", () => {
            // Arrange
            vi.stubEnv("DATABASE_URL", connectionString);
            const baseClient = {
                $extends: vi.fn(() => baseClient),
            };
            function createBaseClient() {
                return baseClient;
            }
            vi.mocked(PrismaClient).mockImplementation(
                createBaseClient as never,
            );

            // Act
            void prisma.account;

            // Assert
            expect(PrismaPg).toHaveBeenCalledWith({
                connectionString,
                options: "-c TimeZone=UTC",
            });
        });
    });

    describe("failure", () => {
        it("throws when DATABASE_URL is not configured", () => {
            // Arrange
            vi.stubEnv("DATABASE_URL", "");

            // Act
            const accessAccount = () => prisma.account;

            // Assert
            expect(accessAccount).toThrow(
                "DATABASE_URL must be configured before using Prisma.",
            );
            expect(PrismaClient).not.toHaveBeenCalled();
        });
    });
});
