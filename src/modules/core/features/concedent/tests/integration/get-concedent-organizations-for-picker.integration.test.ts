import { describe, expect, it } from "vitest";

import { getConcedentOrganizationsForPicker } from "../../application/get-concedent-organizations-for-picker/get-concedent-organizations-for-picker";
import { createConcedent } from "./concedent-initial-data-factory";

describe("getConcedentOrganizationsForPicker", () => {
    describe("success", () => {
        it("includes a newly created concedent organization by id and name", async () => {
            // Arrange
            const organizationName = "OrgName Picker Test Municipality";
            const { organizationId } = await createConcedent({
                organizationName,
                concedentName: "OrgName Picker Test Roads Concedent",
            });

            // Act
            const result = await getConcedentOrganizationsForPicker();

            // Assert
            const found = result.find(
                (option) => option.organizationId === organizationId,
            );
            expect(found?.organizationName).toBe(organizationName);
        });

        it("orders organizations by name ascending", async () => {
            // Arrange
            const firstName = "AAA Picker Sort Test Municipality";
            const secondName = "ZZZ Picker Sort Test Municipality";
            const { organizationId: secondOrganizationId } =
                await createConcedent({
                    organizationName: secondName,
                    concedentName: "ZZZ Picker Sort Test Roads Concedent",
                });
            const { organizationId: firstOrganizationId } =
                await createConcedent({
                    organizationName: firstName,
                    concedentName: "AAA Picker Sort Test Roads Concedent",
                });

            // Act
            const result = await getConcedentOrganizationsForPicker();

            // Assert
            const firstIndex = result.findIndex(
                (option) => option.organizationId === firstOrganizationId,
            );
            const secondIndex = result.findIndex(
                (option) => option.organizationId === secondOrganizationId,
            );
            expect(firstIndex).toBeGreaterThanOrEqual(0);
            expect(secondIndex).toBeGreaterThan(firstIndex);
        });
    });
});
