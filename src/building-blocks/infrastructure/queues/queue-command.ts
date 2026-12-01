import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

import { queueSchema } from "./queue-schema";

const require = createRequire(import.meta.url);
const { loadEnvConfig } = require("@next/env") as typeof import("@next/env");
const allowedCommands = new Set(["migrate", "version"]);
const command = process.argv[2];

if (!command || !allowedCommands.has(command)) {
    throw new Error("Queue command must be one of: migrate, version.");
}

loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
    throw new Error("DATABASE_URL must be configured before managing queues.");
}

const executable = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
const result = spawnSync(
    executable,
    [
        "exec",
        "pg-boss",
        command,
        "--schema",
        queueSchema,
        "--connection-string",
        connectionString,
    ],
    {
        env: process.env,
        shell: process.platform === "win32",
        stdio: "inherit",
    },
);

if (result.error) {
    throw result.error;
}

process.exit(result.status ?? 1);
