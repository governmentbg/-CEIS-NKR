import { describe, expect, it } from "vitest";

import { expectSuccessResult } from "@/tests/default-assertions";

import { success, successValue } from "../../result";

describe("successValue", () => {
    describe("success", () => {
        it("returns the value carried by a success result", () => {
            // Arrange
            const value = { concessionName: "Sunny Beach" };
            const result = success(value);
            expectSuccessResult(result);

            // Act
            const carried = successValue(result);

            // Assert
            expect(carried).toBe(value);
        });
    });
});
