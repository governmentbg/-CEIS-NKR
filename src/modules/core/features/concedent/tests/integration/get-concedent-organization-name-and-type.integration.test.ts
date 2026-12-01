import { describe, expect, it } from "vitest";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { getConcedentOrganizationNameAndType } from "../../application/get-concedent-organization-name-and-type/get-concedent-organization-name-and-type";
import { createConcedent } from "./concedent-initial-data-factory";

describe("getConcedentOrganizationNameAndType", () => {
    describe("success", () => {
        it("returns the concedent's current organization name and type", async () => {
            // Arrange
            const organizationName = "OrgName Riverside Municipality";
            const concedentType = ConcedentType.Municipal;
            const { organizationId } = await createConcedent({
                organizationName,
                concedentName: "OrgName Riverside Roads Concedent",
                concedentType,
            });

            // Act
            const result =
                await getConcedentOrganizationNameAndType(organizationId);

            // Assert
            expect(result?.organizationName).toBe(organizationName);
            expect(result?.concedentType).toBe(concedentType);
        });

        it("returns null for an organization without a concedent", async () => {
            // Arrange
            const missingOrganizationId =
                "00000000-0000-7000-8000-000000000000";

            // Act
            const result = await getConcedentOrganizationNameAndType(
                missingOrganizationId,
            );

            // Assert
            expect(result).toBeNull();
        });
    });
});
