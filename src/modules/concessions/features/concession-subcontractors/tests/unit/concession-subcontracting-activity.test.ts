import { describe, expect, it } from "vitest";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ConcessionSubcontractingActivity } from "../../domain/concession-subcontracting-activity";

const concessionSubcontractingId = "11111111-1111-1111-1111-111111111111";
const originalValue = "Строителство";

describe("ConcessionSubcontractingActivity", () => {
    describe("updateValue", () => {
        describe("failure", () => {
            it("rejects a blank value and keeps the previous value", () => {
                // Arrange
                const createResult = ConcessionSubcontractingActivity.create({
                    concessionSubcontractingId,
                    value: originalValue,
                });
                expectSuccessResult(createResult);
                const activity = createResult.value;

                // Act
                const result = activity.updateValue("   ");

                // Assert
                expectFailureResult(result, {
                    kind: "validation",
                    issuePaths: [["value"]],
                });
                expect(activity.value).toBe(originalValue);
            });
        });
    });
});
