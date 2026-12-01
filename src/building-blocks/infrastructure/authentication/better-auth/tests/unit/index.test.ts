import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    betterAuth: vi.fn(),
    isDevelopmentAuthMode: vi.fn(),
    isSamlAuthMode: vi.fn(),
    isTestEnvironment: vi.fn(),
}));

vi.mock("better-auth", () => ({
    betterAuth: mocks.betterAuth,
}));

vi.mock("better-auth/adapters/prisma", () => ({
    prismaAdapter: vi.fn(() => "prisma-adapter"),
}));

vi.mock("better-auth/next-js", () => ({
    nextCookies: vi.fn(() => "next-cookies-plugin"),
}));

vi.mock("better-auth/plugins", () => ({
    admin: vi.fn(() => "admin-plugin"),
    organization: vi.fn(() => "organization-plugin"),
    testUtils: vi.fn(() => "test-utils-plugin"),
}));

vi.mock("next/headers", () => ({
    headers: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    registerAuditActorSessionResolver: vi.fn(),
    transactionalPrisma: {},
}));

vi.mock("@/building-blocks/infrastructure/authentication/mode", () => ({
    isDevelopmentAuthMode: mocks.isDevelopmentAuthMode,
    isSamlAuthMode: mocks.isSamlAuthMode,
}));

vi.mock(
    "@/building-blocks/infrastructure/environment",
    async (importOriginal) => ({
        ...(await importOriginal()),
        isTestEnvironment: mocks.isTestEnvironment,
    }),
);

type AuthPluginEntry = string | { readonly id: string };

const appName = "National Concessions Registry";
const appBaseUrl = "http://localhost:3000";

async function loadAuthPlugins(): Promise<readonly AuthPluginEntry[]> {
    vi.resetModules();
    const { getAuth } = await import("../../index");

    getAuth();

    const options = mocks.betterAuth.mock.calls[0][0] as {
        readonly plugins: readonly AuthPluginEntry[];
    };

    return options.plugins;
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("APP_NAME", appName);
    vi.stubEnv("APP_BASE_URL", appBaseUrl);
    mocks.betterAuth.mockReturnValue({ api: {}, handler: vi.fn() });
    mocks.isDevelopmentAuthMode.mockReturnValue(false);
    mocks.isSamlAuthMode.mockReturnValue(false);
    mocks.isTestEnvironment.mockReturnValue(false);
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("getAuth", { timeout: 60_000 }, () => {
    describe("success", () => {
        it("registers only the organization, admin and cookie plugins outside the SAML and test modes", async () => {
            // Arrange
            mocks.isSamlAuthMode.mockReturnValue(false);
            mocks.isTestEnvironment.mockReturnValue(false);

            // Act
            const plugins = await loadAuthPlugins();

            // Assert
            expect(plugins).toEqual([
                "organization-plugin",
                "admin-plugin",
                "next-cookies-plugin",
            ]);
        });

        it("registers the eAuth SAML plugin in the SAML mode", async () => {
            // Arrange
            mocks.isSamlAuthMode.mockReturnValue(true);

            // Act
            const plugins = await loadAuthPlugins();

            // Assert
            expect(plugins).toContainEqual(
                expect.objectContaining({ id: "eauth-saml" }),
            );
            expect(plugins).not.toContain("test-utils-plugin");
        });

        it("registers the test utilities in the test environment", async () => {
            // Arrange
            mocks.isTestEnvironment.mockReturnValue(true);

            // Act
            const plugins = await loadAuthPlugins();

            // Assert
            expect(plugins).toContain("test-utils-plugin");
            expect(plugins).toContainEqual(
                expect.objectContaining({ id: "eauth-saml" }),
            );
        });

        it("creates the auth instance once and reuses it", async () => {
            // Arrange
            vi.resetModules();
            const { getAuth } = await import("../../index");

            // Act
            const first = getAuth();
            const second = getAuth();

            // Assert
            expect(second).toBe(first);
            expect(mocks.betterAuth).toHaveBeenCalledTimes(1);
            expect(mocks.betterAuth).toHaveBeenCalledWith(
                expect.objectContaining({ appName, baseURL: appBaseUrl }),
            );
        });
    });
});
