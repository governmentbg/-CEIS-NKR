import { execSync } from "node:child_process";

import { createTestDatabase, dropTestDatabase } from "./database-lifecycle";
import { seedSharedSystemModerator } from "./seed-shared-fixtures";
import { assertTestingDatabase } from "./testing-guard";

// Runs once around the integration project. Creates a fresh test database,
// applies committed migrations (production-faithful), and seeds the
// system-admin bootstrap and the two content-library root folders
// (prisma/seed.ts), plus one shared system-moderator employee reused by every
// test that needs to act as a system moderator (seed-shared-fixtures.ts) —
// every other row is produced by the tests through real Server Actions. The
// returned teardown drops the database after the run. NODE_ENV / DATABASE_URL
// / secrets are already in process.env (loaded by vitest.config.ts) and
// inherited by the child processes.
export default async function setup(): Promise<() => Promise<void>> {
    assertTestingDatabase();

    await createTestDatabase();

    execSync("pnpm exec prisma migrate deploy", {
        stdio: "inherit",
        env: process.env,
    });

    execSync("pnpm db:seed", {
        stdio: "inherit",
        env: process.env,
    });

    await seedSharedSystemModerator();

    return async () => {
        await dropTestDatabase();
    };
}
