import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useBufferedValue } from "../../use-buffered-value";

const commitDelayMs = 300;

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

describe("useBufferedValue", () => {
    describe("success", () => {
        it("commits the typed value once the commit delay has passed without another change", () => {
            // Arrange
            const commit = vi.fn();
            const { result } = renderHook(() =>
                useBufferedValue("initial", commit, commitDelayMs),
            );

            // Act
            act(() => {
                result.current.onChange("typed");
            });

            // Assert
            expect(result.current.value).toBe("typed");
            expect(commit).not.toHaveBeenCalled();
            act(() => {
                vi.advanceTimersByTime(commitDelayMs);
            });
            expect(commit).toHaveBeenCalledTimes(1);
            expect(commit).toHaveBeenCalledWith("typed");
        });

        it("commits only the latest value when changes arrive within the delay", () => {
            // Arrange
            const commit = vi.fn();
            const { result } = renderHook(() =>
                useBufferedValue("initial", commit, commitDelayMs),
            );

            // Act
            act(() => {
                result.current.onChange("t");
            });
            act(() => {
                vi.advanceTimersByTime(commitDelayMs - 1);
            });
            act(() => {
                result.current.onChange("ty");
            });
            act(() => {
                vi.advanceTimersByTime(commitDelayMs);
            });

            // Assert
            expect(commit).toHaveBeenCalledTimes(1);
            expect(commit).toHaveBeenCalledWith("ty");
        });

        it("commits a changed value immediately on blur and cancels the pending commit", () => {
            // Arrange
            const commit = vi.fn();
            const { result } = renderHook(() =>
                useBufferedValue("initial", commit, commitDelayMs),
            );
            act(() => {
                result.current.onChange("blurred");
            });

            // Act
            act(() => {
                result.current.onBlur();
            });
            act(() => {
                vi.advanceTimersByTime(commitDelayMs);
            });

            // Assert
            expect(commit).toHaveBeenCalledTimes(1);
            expect(commit).toHaveBeenCalledWith("blurred");
        });

        it("does not commit on blur when the value has not changed since the last commit", () => {
            // Arrange
            const commit = vi.fn();
            const { result } = renderHook(() =>
                useBufferedValue("initial", commit, commitDelayMs),
            );

            // Act
            act(() => {
                result.current.onBlur();
            });

            // Assert
            expect(commit).not.toHaveBeenCalled();
        });

        it("adopts a new upstream value and drops any pending typed value", () => {
            // Arrange
            const commit = vi.fn();
            const { result, rerender } = renderHook(
                ({ upstream }: { upstream: string }) =>
                    useBufferedValue(upstream, commit, commitDelayMs),
                { initialProps: { upstream: "initial" } },
            );
            act(() => {
                result.current.onChange("typed");
            });

            // Act
            rerender({ upstream: "from server" });
            act(() => {
                vi.advanceTimersByTime(commitDelayMs);
            });

            // Assert
            expect(result.current.value).toBe("from server");
            expect(commit).not.toHaveBeenCalled();
        });

        it("commits the pending value when the component unmounts before the delay", () => {
            // Arrange
            const commit = vi.fn();
            const { result, unmount } = renderHook(() =>
                useBufferedValue("initial", commit, commitDelayMs),
            );
            act(() => {
                result.current.onChange("leaving");
            });

            // Act
            unmount();

            // Assert
            expect(commit).toHaveBeenCalledTimes(1);
            expect(commit).toHaveBeenCalledWith("leaving");
        });

        it("does not commit on unmount when nothing is pending", () => {
            // Arrange
            const commit = vi.fn();
            const { unmount } = renderHook(() =>
                useBufferedValue("initial", commit, commitDelayMs),
            );

            // Act
            unmount();

            // Assert
            expect(commit).not.toHaveBeenCalled();
        });
    });
});
