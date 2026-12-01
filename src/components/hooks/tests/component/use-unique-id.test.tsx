import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useUniqueId } from "../../use-unique-id";

function colonFreeIdPattern(prefix: string): RegExp {
    return new RegExp(["^", prefix, "-[^:]+", "$"].join(""));
}

describe("useUniqueId", () => {
    describe("success", () => {
        it("returns the provided id unchanged", () => {
            // Arrange
            const id = "concession-name";

            // Act
            const { result } = renderHook(() => useUniqueId(id));

            // Assert
            expect(result.current).toBe(id);
        });

        it("generates a colon-free id with the default prefix", () => {
            // Arrange
            const defaultPrefix = "id";

            // Act
            const { result } = renderHook(() => useUniqueId());

            // Assert
            expect(result.current).toMatch(colonFreeIdPattern(defaultPrefix));
        });

        it("generates a colon-free id with a custom prefix", () => {
            // Arrange
            const prefix = "field";

            // Act
            const { result } = renderHook(() => useUniqueId(undefined, prefix));

            // Assert
            expect(result.current).toMatch(colonFreeIdPattern(prefix));
        });

        it("keeps the generated id stable across re-renders", () => {
            // Arrange
            const { result, rerender } = renderHook(() => useUniqueId());
            const firstId = result.current;

            // Act
            rerender();

            // Assert
            expect(result.current).toBe(firstId);
        });
    });
});
