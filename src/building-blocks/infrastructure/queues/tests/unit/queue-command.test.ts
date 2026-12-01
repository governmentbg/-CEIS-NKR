import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { queueSchema } from "../../queue-schema";

const mocks = vi.hoisted(() => ({
    spawnSync: vi.fn(),
}));

vi.mock("node:child_process", () => ({
    spawnSync: mocks.spawnSync,
}));

const connectionString = "postgresql://nkr:secret@localhost:5432/nkr_test";
const originalArgv = process.argv;
const originalDatabaseUrl = process.env.DATABASE_URL;
const originalPlatform = Object.getOwnPropertyDescriptor(process, "platform");

function setCommand(command: string | undefined): void {
    process.argv = [
        "node",
        "queue-command",
        ...(command === undefined ? [] : [command]),
    ];
}

function setPlatform(platform: NodeJS.Platform): void {
    Object.defineProperty(process, "platform", {
        configurable: true,
        value: platform,
    });
}

async function runQueueCommand(): Promise<void> {
    vi.resetModules();
    await import("../../queue-command");
}

beforeEach(() => {
    process.env.DATABASE_URL = connectionString;
    setPlatform("linux");
    mocks.spawnSync.mockReturnValue({ error: undefined, status: 0 });
    vi.spyOn(process, "exit").mockImplementation((() => undefined) as never);
});

afterEach(() => {
    process.argv = originalArgv;
    if (originalDatabaseUrl === undefined) {
        delete process.env.DATABASE_URL;
    } else {
        process.env.DATABASE_URL = originalDatabaseUrl;
    }
    if (originalPlatform) {
        Object.defineProperty(process, "platform", originalPlatform);
    }
    vi.restoreAllMocks();
});

describe("queue-command", () => {
    describe("success", () => {
        it("runs pg-boss against the queue schema and exits with its status", async () => {
            // Arrange
            setCommand("migrate");

            // Act
            await runQueueCommand();

            // Assert
            expect(mocks.spawnSync).toHaveBeenCalledWith(
                "pnpm",
                [
                    "exec",
                    "pg-boss",
                    "migrate",
                    "--schema",
                    queueSchema,
                    "--connection-string",
                    connectionString,
                ],
                {
                    env: process.env,
                    shell: false,
                    stdio: "inherit",
                },
            );
            expect(process.exit).toHaveBeenCalledWith(0);
        });

        it("runs the pnpm command through a shell on Windows", async () => {
            // Arrange
            setCommand("version");
            setPlatform("win32");

            // Act
            await runQueueCommand();

            // Assert
            expect(mocks.spawnSync).toHaveBeenCalledWith(
                "pnpm.cmd",
                expect.arrayContaining(["pg-boss", "version"]),
                expect.objectContaining({ shell: true }),
            );
        });

        it("exits with failure when pg-boss reports no exit status", async () => {
            // Arrange
            setCommand("version");
            mocks.spawnSync.mockReturnValue({ error: undefined, status: null });

            // Act
            await runQueueCommand();

            // Assert
            expect(process.exit).toHaveBeenCalledWith(1);
        });
    });

    describe("failure", () => {
        it("refuses to run without a command", async () => {
            // Arrange
            setCommand(undefined);

            // Act
            const act = runQueueCommand();

            // Assert
            await expect(act).rejects.toThrow(
                "Queue command must be one of: migrate, version.",
            );
            expect(mocks.spawnSync).not.toHaveBeenCalled();
        });

        it("refuses a command outside the allowed list", async () => {
            // Arrange
            setCommand("drop");

            // Act
            const act = runQueueCommand();

            // Assert
            await expect(act).rejects.toThrow(
                "Queue command must be one of: migrate, version.",
            );
            expect(mocks.spawnSync).not.toHaveBeenCalled();
        });

        it("refuses to run without a database connection string", async () => {
            // Arrange
            setCommand("migrate");
            process.env.DATABASE_URL = "";

            // Act
            const act = runQueueCommand();

            // Assert
            await expect(act).rejects.toThrow(
                "DATABASE_URL must be configured before managing queues.",
            );
            expect(mocks.spawnSync).not.toHaveBeenCalled();
        });

        it("rethrows an error that prevents pg-boss from starting", async () => {
            // Arrange
            setCommand("migrate");
            const spawnError = new Error("spawn pnpm ENOENT");
            mocks.spawnSync.mockReturnValue({
                error: spawnError,
                status: null,
            });

            // Act
            const act = runQueueCommand();

            // Assert
            await expect(act).rejects.toBe(spawnError);
        });
    });
});
