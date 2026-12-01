import { beforeEach, vi } from "vitest";

import { revalidatePathMock } from "./module-test-doubles";

// Mocked once for every unit test so a file needing it does not declare its
// own module mock, which would move it to the slower isolated project. The
// double lives in its own module: this setup runs again for every test file in
// the shared module graph, and a fresh vi.fn() per run would leave modules
// loaded by an earlier file holding a different function than the test asserts on.
vi.mock("next/cache", async () => ({
    revalidatePath: (await import("./module-test-doubles")).revalidatePathMock,
}));

beforeEach(() => {
    revalidatePathMock.mockReset();
});
