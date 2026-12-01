import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useConsumeSearchParam } from "../../use-consume-search-param";

const paramName = "published";
const pathname = "/concedent/procedures/procedure-1";
const hash = "#documents";

describe("useConsumeSearchParam", () => {
    let originalUrl: string;

    beforeEach(() => {
        originalUrl = window.location.href;
    });

    afterEach(() => {
        vi.restoreAllMocks();
        window.history.replaceState(null, "", originalUrl);
    });

    describe("success", () => {
        it("drops the parameter while keeping the path, other parameters and hash", () => {
            // Arrange
            const otherParams = "tab=parties";
            window.history.replaceState(
                null,
                "",
                `${pathname}?${paramName}=1&${otherParams}${hash}`,
            );

            // Act
            renderHook(() => useConsumeSearchParam(paramName));

            // Assert
            expect(window.location.pathname).toBe(pathname);
            expect(window.location.search).toBe(`?${otherParams}`);
            expect(window.location.hash).toBe(hash);
        });

        it("leaves the history untouched when the parameter is absent", () => {
            // Arrange
            const search = "?tab=parties";
            window.history.replaceState(null, "", `${pathname}${search}`);
            const replaceState = vi.spyOn(window.history, "replaceState");

            // Act
            renderHook(() => useConsumeSearchParam(paramName));

            // Assert
            expect(replaceState).not.toHaveBeenCalled();
            expect(window.location.search).toBe(search);
        });
    });
});
