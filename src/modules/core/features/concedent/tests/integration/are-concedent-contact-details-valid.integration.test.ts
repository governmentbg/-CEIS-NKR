import { describe, expect, it } from "vitest";

import { areConcedentContactDetailsValid } from "../../application/are-concedent-contact-details-valid/are-concedent-contact-details-valid";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "./concedent-initial-data-factory";

describe("areConcedentContactDetailsValid", () => {
    describe("success", () => {
        it("returns false for a newly created concedent with empty contact details", async () => {
            // Arrange
            const { organizationId } = await createConcedent({
                organizationName: "ContactValid Elmwood Municipality",
                concedentName: "ContactValid Elmwood Roads Concedent",
            });

            // Act
            const result =
                await areConcedentContactDetailsValid(organizationId);

            // Assert
            expect(result).toBe(false);
        });

        it("returns true after both contact details records are filled", async () => {
            // Arrange
            const { concedentId, organizationId } = await createConcedent({
                organizationName: "ContactValid Oakfield Municipality",
                concedentName: "ContactValid Oakfield Roads Concedent",
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedentId);

            // Act
            const result =
                await areConcedentContactDetailsValid(organizationId);

            // Assert
            expect(result).toBe(true);
        });

        it("returns false for an organization without a concedent", async () => {
            // Arrange
            const missingOrganizationId =
                "00000000-0000-7000-8000-000000000000";

            // Act
            const result = await areConcedentContactDetailsValid(
                missingOrganizationId,
            );

            // Assert
            expect(result).toBe(false);
        });
    });
});
