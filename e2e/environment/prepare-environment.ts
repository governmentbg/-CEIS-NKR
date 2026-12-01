import { execSync } from "node:child_process";
import { access, cp } from "node:fs/promises";
import path from "node:path";

import nextEnv from "@next/env";

import { bundleWorker } from "./bundle-worker";

// Runs before Playwright, not inside it: `webServer` is started before
// `globalSetup`, so a database created there would arrive after the server has
// already tried to read from it. Mirrors `pretest:integration`.
Reflect.set(process.env, "NODE_ENV", process.env.NODE_ENV ?? "test");

const runtimeDatabaseUrl = process.env.DATABASE_URL;
nextEnv.loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");
if (runtimeDatabaseUrl) {
    process.env.DATABASE_URL = runtimeDatabaseUrl;
}

const { createTestDatabase } = await import(
    "../../src/tests/integration/database-lifecycle"
);
const { assertTestingDatabase } = await import(
    "../../src/tests/integration/testing-guard"
);
const { createFixtureClient, seedRegisterFixtures } = await import(
    "../data/seed-register-fixtures"
);
const { seedConcedentOfficer } = await import("../data/seed-concedent-officer");

// `output: "standalone"` emits a self-contained server but leaves out the built
// client assets and `public/`, expecting the deployment step to place them. The
// suite runs that same server, so it needs the same step — without it every page
// loads unstyled and the language catalogues under `public/languages` 404, which
// would make the accessibility run meaningless.
async function prepareStandaloneAssets(): Promise<void> {
    const root = process.cwd();
    const standalone = path.join(root, ".next", "standalone");

    try {
        await access(standalone);
    } catch {
        throw new Error(
            "`.next/standalone` is missing. Run `pnpm build` before the e2e suite.",
        );
    }

    await cp(
        path.join(root, ".next", "static"),
        path.join(standalone, ".next", "static"),
        { recursive: true },
    );
    await cp(path.join(root, "public"), path.join(standalone, "public"), {
        recursive: true,
    });
}

assertTestingDatabase();

await prepareStandaloneAssets();
await bundleWorker();

// Drops and recreates, so every run starts from the seeded rows alone. The
// concedent specs then publish procedures and concessions of their own into
// the same registers, so a public spec asserts on its seeded rows by their
// unique values rather than on what else the register holds.
await createTestDatabase();
execSync("pnpm exec prisma migrate deploy", {
    stdio: "inherit",
    env: process.env,
});
// The queue lives in its own schema outside the Prisma migrations, and every
// action that raises a domain event enqueues it in the same transaction.
execSync("pnpm jobs:migrate", {
    stdio: "inherit",
    env: process.env,
});

const prisma = createFixtureClient();

try {
    await seedRegisterFixtures(prisma);
    await seedConcedentOfficer(prisma);
} finally {
    await prisma.$disconnect();
}

console.log("End-to-end environment prepared.");
