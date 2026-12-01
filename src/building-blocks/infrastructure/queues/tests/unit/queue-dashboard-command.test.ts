import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    spawn: vi.fn(),
}));

vi.mock("node:child_process", () => ({
    spawn: mocks.spawn,
}));

const dashboardConnectionString =
    "postgresql://dashboard:secret@localhost:5432/nkr_test";
const dashboardHost = "127.0.0.1";
const dashboardEnvironmentNames = [
    "PGBOSS_DASHBOARD_DATABASE_URL",
    "PGBOSS_DASHBOARD_SCHEMA",
    "PGBOSS_DASHBOARD_PORT",
    "PGBOSS_DASHBOARD_HOST",
    "PGBOSS_DASHBOARD_AUTH_USERNAME",
    "PGBOSS_DASHBOARD_AUTH_PASSWORD",
] as const;
const originalEnvironment = Object.fromEntries(
    dashboardEnvironmentNames.map((name) => [name, process.env[name]]),
);
const originalPlatform = Object.getOwnPropertyDescriptor(process, "platform");

function setPlatform(platform: NodeJS.Platform): void {
    Object.defineProperty(process, "platform", {
        configurable: true,
        value: platform,
    });
}

async function startDashboard(): Promise<EventEmitter> {
    const child = new EventEmitter();
    mocks.spawn.mockReturnValue(child);
    vi.resetModules();
    await import("../../queue-dashboard-command");

    return child;
}

beforeEach(() => {
    process.env.PGBOSS_DASHBOARD_DATABASE_URL = dashboardConnectionString;
    process.env.PGBOSS_DASHBOARD_HOST = dashboardHost;
    process.env.PGBOSS_DASHBOARD_AUTH_USERNAME = "operator";
    process.env.PGBOSS_DASHBOARD_AUTH_PASSWORD = "dashboard-password";
    delete process.env.PGBOSS_DASHBOARD_SCHEMA;
    delete process.env.PGBOSS_DASHBOARD_PORT;
    setPlatform("linux");
    vi.spyOn(process, "exit").mockImplementation((() => undefined) as never);
});

afterEach(() => {
    for (const name of dashboardEnvironmentNames) {
        const value = originalEnvironment[name];
        if (value === undefined) {
            delete process.env[name];
        } else {
            process.env[name] = value;
        }
    }
    if (originalPlatform) {
        Object.defineProperty(process, "platform", originalPlatform);
    }
    mocks.spawn.mockReset();
    vi.restoreAllMocks();
});

describe("queue-dashboard-command", () => {
    describe("success", () => {
        it("starts the dashboard on the default schema and port, bound to the configured host, with the dashboard database", async () => {
            // Arrange
            const dashboardSchema = "pgboss";
            const dashboardPort = "3002";

            // Act
            await startDashboard();

            // Assert
            expect(mocks.spawn).toHaveBeenCalledWith("pg-boss-dashboard", [], {
                env: expect.objectContaining({
                    DATABASE_URL: dashboardConnectionString,
                    PGBOSS_SCHEMA: dashboardSchema,
                    PORT: dashboardPort,
                    HOST: dashboardHost,
                }),
                shell: false,
                stdio: "inherit",
            });
        });

        it("starts the dashboard on the configured schema and port", async () => {
            // Arrange
            const dashboardSchema = "dashboard";
            const dashboardPort = "4000";
            process.env.PGBOSS_DASHBOARD_SCHEMA = dashboardSchema;
            process.env.PGBOSS_DASHBOARD_PORT = dashboardPort;

            // Act
            await startDashboard();

            // Assert
            expect(mocks.spawn).toHaveBeenCalledWith(
                "pg-boss-dashboard",
                [],
                expect.objectContaining({
                    env: expect.objectContaining({
                        PGBOSS_SCHEMA: dashboardSchema,
                        PORT: dashboardPort,
                    }),
                }),
            );
        });

        it("runs the dashboard through a shell on Windows", async () => {
            // Arrange
            setPlatform("win32");

            // Act
            await startDashboard();

            // Assert
            expect(mocks.spawn).toHaveBeenCalledWith(
                "pg-boss-dashboard",
                [],
                expect.objectContaining({ shell: true }),
            );
        });

        it("exits with the dashboard's exit code", async () => {
            // Arrange
            const child = await startDashboard();

            // Act
            child.emit("exit", 3, null);

            // Assert
            expect(process.exit).toHaveBeenCalledWith(3);
        });

        it("exits successfully when the dashboard exits without a code", async () => {
            // Arrange
            const child = await startDashboard();

            // Act
            child.emit("exit", null, null);

            // Assert
            expect(process.exit).toHaveBeenCalledWith(0);
        });

        it("terminates with the dashboard's signal when it is killed", async () => {
            // Arrange
            const child = await startDashboard();
            const killSpy = vi
                .spyOn(process, "kill")
                .mockImplementation(() => true);

            // Act
            child.emit("exit", null, "SIGTERM");

            // Assert
            expect(killSpy).toHaveBeenCalledWith(process.pid, "SIGTERM");
            expect(process.exit).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("refuses to start without a dashboard database connection string", async () => {
            // Arrange
            delete process.env.PGBOSS_DASHBOARD_DATABASE_URL;

            // Act
            const act = startDashboard();

            // Assert
            await expect(act).rejects.toThrow(
                "PGBOSS_DASHBOARD_DATABASE_URL must be configured before starting the queue dashboard.",
            );
            expect(mocks.spawn).not.toHaveBeenCalled();
        });

        it("refuses to start without a dashboard host, so the dashboard never listens on every interface", async () => {
            // Arrange
            delete process.env.PGBOSS_DASHBOARD_HOST;

            // Act
            const act = startDashboard();

            // Assert
            await expect(act).rejects.toThrow(
                "PGBOSS_DASHBOARD_HOST must be configured before starting the queue dashboard.",
            );
            expect(mocks.spawn).not.toHaveBeenCalled();
        });

        it.each([
            "PGBOSS_DASHBOARD_AUTH_USERNAME",
            "PGBOSS_DASHBOARD_AUTH_PASSWORD",
        ])(
            "refuses to start without %s, so the dashboard never runs unauthenticated",
            async (name) => {
                // Arrange
                delete process.env[name];

                // Act
                const act = startDashboard();

                // Assert
                await expect(act).rejects.toThrow(
                    "PGBOSS_DASHBOARD_AUTH_USERNAME and PGBOSS_DASHBOARD_AUTH_PASSWORD must be configured before starting the queue dashboard.",
                );
                expect(mocks.spawn).not.toHaveBeenCalled();
            },
        );

        it("rethrows an error that prevents the dashboard from starting", async () => {
            // Arrange
            const child = await startDashboard();
            const startError = new Error("pg-boss-dashboard not found");

            // Act
            const act = () => child.emit("error", startError);

            // Assert
            expect(act).toThrow(startError);
        });
    });
});
