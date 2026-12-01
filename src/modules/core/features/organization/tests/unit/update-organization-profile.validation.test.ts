import { describe, expect, it } from "vitest";

import { updateOrganizationProfileSchema } from "../../application/update-organization-profile/update-organization-profile.validation";

const organizationId = "11111111-1111-7111-8111-111111111111";

describe("updateOrganizationProfileSchema", () => {
    describe("success", () => {
        it("accepts a name with the organization id it renames", () => {
            // Arrange
            const input = { name: "Община Нова", organizationId };

            // Act
            const result = updateOrganizationProfileSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(true);
            expect(result.data).toEqual(input);
        });
    });

    describe("failure", () => {
        it("rejects a blank name", () => {
            // Arrange
            const input = { name: "   ", organizationId };

            // Act
            const result = updateOrganizationProfileSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(false);
        });
    });
});
