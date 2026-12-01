import { test as base } from "@playwright/test";

import type { PrismaClient } from "@/generated/prisma/client";

import { createFixtureClient } from "../data/seed-register-fixtures";

export const test = base.extend<object, { fixtureDatabase: PrismaClient }>({
    fixtureDatabase: [
        // biome-ignore lint/correctness/noEmptyPattern: Playwright requires the fixtures argument to be destructured.
        async ({}, use) => {
            const prisma = createFixtureClient();
            await use(prisma);
            await prisma.$disconnect();
        },
        { scope: "worker" },
    ],
});

export { expect } from "@playwright/test";
