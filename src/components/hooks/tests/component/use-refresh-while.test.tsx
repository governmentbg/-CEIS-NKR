import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useRefreshWhile } from "../../use-refresh-while";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));

vi.mock("next/navigation", () => ({
    useRouter: () => router,
}));

const initialDelayMs = 2_000;
const maxDelayMs = 30_000;

describe("useRefreshWhile", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        router.refresh.mockReset();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe("success", () => {
        it("never refreshes while not waiting", () => {
            // Arrange
            renderHook(() => useRefreshWhile(false));

            // Act
            vi.advanceTimersByTime(maxDelayMs * 4);

            // Assert
            expect(router.refresh).not.toHaveBeenCalled();
        });

        it("refreshes after the initial delay", () => {
            // Arrange
            renderHook(() => useRefreshWhile(true));

            // Act
            vi.advanceTimersByTime(initialDelayMs - 1);
            const refreshesBeforeDelay = router.refresh.mock.calls.length;
            vi.advanceTimersByTime(1);

            // Assert
            expect(refreshesBeforeDelay).toBe(0);
            expect(router.refresh).toHaveBeenCalledTimes(1);
        });

        it("doubles the delay between refreshes up to the ceiling", () => {
            // Arrange
            const expectedDelaysMs = [
                2_000,
                4_000,
                8_000,
                16_000,
                maxDelayMs,
                maxDelayMs,
            ];
            const elapsedAtRefreshMs: number[] = [];
            router.refresh.mockImplementation(() => {
                elapsedAtRefreshMs.push(Date.now());
            });
            const startedAtMs = Date.now();
            renderHook(() => useRefreshWhile(true));

            // Act
            vi.advanceTimersByTime(
                expectedDelaysMs.reduce((total, delay) => total + delay, 0),
            );

            // Assert
            const delaysMs = elapsedAtRefreshMs.map(
                (elapsedMs, index) =>
                    elapsedMs - (elapsedAtRefreshMs[index - 1] ?? startedAtMs),
            );
            expect(delaysMs).toEqual(expectedDelaysMs);
        });

        it("stops refreshing once unmounted", () => {
            // Arrange
            const { unmount } = renderHook(() => useRefreshWhile(true));
            vi.advanceTimersByTime(initialDelayMs);

            // Act
            unmount();
            vi.advanceTimersByTime(maxDelayMs * 4);

            // Assert
            expect(router.refresh).toHaveBeenCalledTimes(1);
        });
    });
});
