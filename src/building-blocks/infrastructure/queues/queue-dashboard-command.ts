import { spawn } from "node:child_process";

const dashboardConnectionString = process.env.PGBOSS_DASHBOARD_DATABASE_URL;

if (!dashboardConnectionString) {
    throw new Error(
        "PGBOSS_DASHBOARD_DATABASE_URL must be configured before starting the queue dashboard.",
    );
}

if (
    !process.env.PGBOSS_DASHBOARD_AUTH_USERNAME ||
    !process.env.PGBOSS_DASHBOARD_AUTH_PASSWORD
) {
    throw new Error(
        "PGBOSS_DASHBOARD_AUTH_USERNAME and PGBOSS_DASHBOARD_AUTH_PASSWORD must be configured before starting the queue dashboard.",
    );
}

// pg-boss-dashboard listens on every network interface unless HOST is set.
const dashboardHost = process.env.PGBOSS_DASHBOARD_HOST;

if (!dashboardHost) {
    throw new Error(
        "PGBOSS_DASHBOARD_HOST must be configured before starting the queue dashboard.",
    );
}

const dashboardSchema = process.env.PGBOSS_DASHBOARD_SCHEMA ?? "pgboss";
const dashboardPort = process.env.PGBOSS_DASHBOARD_PORT ?? "3002";
const command = "pg-boss-dashboard";

const dashboardProcess = spawn(command, [], {
    env: {
        ...process.env,
        DATABASE_URL: dashboardConnectionString,
        PGBOSS_SCHEMA: dashboardSchema,
        PORT: dashboardPort,
        HOST: dashboardHost,
    },
    shell: process.platform === "win32",
    stdio: "inherit",
});

dashboardProcess.on("error", (error) => {
    throw error;
});

dashboardProcess.on("exit", (code, signal) => {
    if (signal) {
        process.kill(process.pid, signal);
        return;
    }

    process.exit(code ?? 0);
});
