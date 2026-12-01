import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
    useRouter: vi.fn(),
}));

import { useRouter } from "next/navigation";

import { useRefreshOnHistoryTraversal } from "../../use-refresh-on-history-traversal";

const refresh = vi.fn();
const router = { refresh } as unknown as ReturnType<typeof useRouter>;

let pageNumber = 0;

function landByHistoryTraversal() {
    window.dispatchEvent(new PopStateEvent("popstate"));
}

function renderForm() {
    const reported: boolean[] = [];
    const rendered = renderHook(() => {
        const isAwaitingRefresh = useRefreshOnHistoryTraversal();
        reported.push(isAwaitingRefresh);

        return isAwaitingRefresh;
    });

    return { ...rendered, reported };
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useRouter).mockReturnValue(router);
    pageNumber += 1;
    window.history.replaceState(null, "", `/forms/${pageNumber}`);
});

describe("useRefreshOnHistoryTraversal", () => {
    describe("success", () => {
        it("leaves a form reached by an ordinary navigation as it is", () => {
            // Arrange / Act
            const { result } = renderForm();

            // Assert
            expect(result.current).toBe(false);
            expect(refresh).not.toHaveBeenCalled();
        });

        it("re-reads a form that mounts after Back or Forward landed on its page", () => {
            // Arrange
            landByHistoryTraversal();

            // Act
            const { result, reported } = renderForm();

            // Assert
            expect(reported[0]).toBe(true);
            expect(refresh).toHaveBeenCalledTimes(1);
            expect(result.current).toBe(false);
        });

        it("re-reads a mounted form when Back or Forward lands on it", () => {
            // Arrange
            const { result, reported } = renderForm();

            // Act
            act(() => {
                landByHistoryTraversal();
            });

            // Assert
            expect(reported).toContain(true);
            expect(refresh).toHaveBeenCalledTimes(1);
            expect(result.current).toBe(false);
        });

        it("re-reads again for every further Back or Forward", () => {
            // Arrange
            renderForm();

            // Act
            act(() => {
                landByHistoryTraversal();
            });
            act(() => {
                landByHistoryTraversal();
            });

            // Assert
            expect(refresh).toHaveBeenCalledTimes(2);
        });

        it("does not re-read a form that remounts on the page it already re-read", () => {
            // Arrange
            landByHistoryTraversal();
            renderForm().unmount();
            refresh.mockClear();

            // Act
            const { result } = renderForm();

            // Assert
            expect(result.current).toBe(false);
            expect(refresh).not.toHaveBeenCalled();
        });

        it("does not re-read a form on another page than the one Back or Forward landed on", () => {
            // Arrange
            landByHistoryTraversal();
            window.history.pushState(null, "", `/forms/${pageNumber}/next`);

            // Act
            const { result } = renderForm();

            // Assert
            expect(result.current).toBe(false);
            expect(refresh).not.toHaveBeenCalled();
        });
    });
});
