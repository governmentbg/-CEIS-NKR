import { afterAll, beforeEach } from "vitest";

import { prisma } from "@/building-blocks/infrastructure/database";
import { resetTestRequestState } from "./context";
import { resetModuleTestDoubles } from "./module-test-doubles";
import { resetTedENoticeClientTestDouble } from "./ted-enotice-client-test-double";

// Tables are intentionally NOT cleared between tests: the system-admin bootstrap
// is seeded once and tests build on top of it through real Server Actions. Only
// in-memory mock state (captured events, request headers, module doubles) is
// reset per test.
beforeEach(() => {
    resetTestRequestState();
    resetModuleTestDoubles();
    resetTedENoticeClientTestDouble();
});

afterAll(async () => {
    await prisma.$disconnect();
});
