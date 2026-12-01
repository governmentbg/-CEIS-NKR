import nextEnv from "@next/env";
import { defineConfig, devices } from "@playwright/test";
import { concedentOfficer } from "./e2e/data/concedent-officer";
import { bundledWorkerPath } from "./e2e/environment/bundled-worker-path";

// Same env contract as vitest.config.ts: NODE_ENV=test makes @next/env load
// `.env.test`, and a CI/shell-provided DATABASE_URL must win over the committed
// default.
Reflect.set(process.env, "NODE_ENV", process.env.NODE_ENV ?? "test");

const runtimeDatabaseUrl = process.env.DATABASE_URL;
nextEnv.loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");
if (runtimeDatabaseUrl) {
    process.env.DATABASE_URL = runtimeDatabaseUrl;
}

const baseURL = process.env.APP_BASE_URL ?? "http://localhost:3110";
const port = Number(new URL(baseURL).port || 3000);
const isUiMode = process.argv.includes("--ui");

// `.env.test` is already resolved into process.env above. The values are
// forwarded explicitly because the server and worker run with
// NODE_ENV=production, under which @next/env would look for `.env.production`
// and find none of the test configuration they need.
const serverEnvironment = {
    ...(process.env as Record<string, string>),
    NODE_ENV: "production",
    PORT: String(port),
    HOSTNAME: "0.0.0.0",
};

export default defineConfig({
    testDir: "./e2e",
    // The accessibility suite asserts on rendered output, so a flake is a real
    // signal rather than something to paper over with a retry.
    retries: 0,
    fullyParallel: false,
    workers: 1,
    forbidOnly: Boolean(process.env.CI),
    reporter: process.env.CI
        ? [
              ["junit", { outputFile: "e2e-results/junit.xml" }],
              [
                  "./e2e/sonar-reporter.ts",
                  { outputFile: "e2e-results/sonar-report.xml" },
              ],
              ["list"],
          ]
        : [["list"]],
    use: {
        baseURL,
        // The registry's users are in Bulgaria; calendars and "today" follow
        // their zone rather than the machine running the suite.
        timezoneId: "Europe/Sofia",
        // UI mode replays a recorded trace rather than showing a live browser,
        // so it needs one even when the test passed. A run that keeps every
        // trace is wasteful in CI, where only failures are worth investigating.
        trace: isUiMode ? "on" : "retain-on-failure",
        screenshot: "only-on-failure",
        // Playwright's own Chromium download is glibc-only and cannot run on
        // the Alpine (musl) CI image, which ships Chromium as a system package
        // instead — point at it there and fall back to Playwright's own
        // browser everywhere else.
        launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
            ? {
                  executablePath:
                      process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
              }
            : undefined,
    },
    projects: [
        {
            name: "setup",
            testMatch: /\.setup\.ts$/,
            use: { ...devices["Desktop Chrome"] },
        },
        {
            name: "public",
            testMatch: /\/public\/.*\.spec\.ts$/,
            use: { ...devices["Desktop Chrome"] },
        },
        {
            name: "concedent",
            testMatch: /\/concedent\/.*\.spec\.ts$/,
            dependencies: ["setup"],
            use: {
                ...devices["Desktop Chrome"],
                storageState: concedentOfficer.storageState,
            },
        },
    ],
    // The production build, so the pages under test are the ones that ship:
    // dev-mode overlays and unminified output would change what axe sees. The
    // project builds `output: "standalone"`, which `next start` refuses to
    // serve, so the emitted server is run directly — `pnpm e2e:prepare` first
    // copies in the static assets and `public/` that the standalone output
    // deliberately leaves out.
    webServer: [
        {
            command: "node .next/standalone/server.js",
            url: baseURL,
            // `pnpm e2e:prepare` recreates the database, so a server left running
            // from a previous invocation holds connections to a database that no
            // longer exists and every page renders a 500. UI mode is the exception:
            // it prepares once and then re-runs tests inside a single session, so it
            // must keep the server it started rather than restart it each time.
            reuseExistingServer: isUiMode,
            timeout: 180_000,
            // Defaults to "ignore" for stdout, which would silently swallow
            // Next.js's own startup/ready log and hide why the server never
            // answers the health check.
            stdout: "pipe",
            stderr: "pipe",
            // `.env.test` is already resolved into process.env above. The values are
            // forwarded explicitly because the server runs with NODE_ENV=production,
            // under which @next/env would look for `.env.production` and find none
            // of the test configuration it needs.
            env: {
                ...(process.env as Record<string, string>),
                NODE_ENV: "production",
                PORT: String(port),
                // The standalone server binds to `process.env.HOSTNAME` when set,
                // and Docker sets it to the container id for every container —
                // spreading `process.env` above would otherwise make the server
                // bind to that id instead of all interfaces, so `localhost` (this
                // config's `baseURL`) could never reach it.
                HOSTNAME: "0.0.0.0",
            },
        },
        // Publishing only enqueues domain events; the worker is what takes a
        // notice from submitted to published and opens the procedure or
        // concession. `pnpm e2e:prepare` bundles it, and it serves no HTTP, so
        // readiness is its start-up log line.
        {
            command: `node --require ./src/building-blocks/infrastructure/runtime/server-only-register.cjs --require ./src/building-blocks/infrastructure/runtime/environment-register.cjs ${bundledWorkerPath}`,
            wait: { stdout: /"message":"worker\.started"/ },
            timeout: 60_000,
            stdout: "pipe",
            stderr: "pipe",
            env: { ...serverEnvironment, BACKGROUND_JOBS_ENABLED: "true" },
        },
    ],
});
