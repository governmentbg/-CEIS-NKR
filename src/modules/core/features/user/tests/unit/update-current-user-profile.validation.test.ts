import { describe, expect, it } from "vitest";

import { updateCurrentUserProfileSchema } from "../../application/update-current-user-profile/update-current-user-profile.validation";

const validInput = {
    email: "ivan@example.test",
    culture: "bg",
    firstName: "Ivan",
    lastName: "",
    middleName: "",
    phone: "",
    workPosition: "",
};

describe("updateCurrentUserProfileSchema", () => {
    describe("success", () => {
        it("turns empty optional fields into null", () => {
            // Arrange
            const input = validInput;

            // Act
            const result = updateCurrentUserProfileSchema.parse(input);

            // Assert
            expect(result.lastName).toBeNull();
            expect(result.middleName).toBeNull();
            expect(result.workPosition).toBeNull();
            expect(result.phone).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects a culture that is not submitted as text", () => {
            // Arrange
            const input = { ...validInput, culture: 42 };

            // Act
            const result = updateCurrentUserProfileSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(false);
            expect(result.error?.issues.map((issue) => issue.path)).toEqual([
                ["culture"],
            ]);
        });
    });
});
