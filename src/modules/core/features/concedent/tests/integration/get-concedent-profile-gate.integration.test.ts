import { describe, expect, it } from "vitest";

import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { getConcedentProfileGate } from "../../application/get-concedent-profile-gate/get-concedent-profile-gate";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "./concedent-initial-data-factory";

describe("getConcedentProfileGate", () => {
    describe("success", () => {
        it("returns a valid profile once both contact details records are filled", async () => {
            // Arrange
            const { concedentId, organizationId } = await createConcedent({
                organizationName: uniqueName("ProfileGate Valid Org"),
                concedentName: uniqueName("ProfileGate Valid Conc"),
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedentId);

            // Act
            const result = await getConcedentProfileGate(organizationId);

            // Assert
            expect(result).toEqual({
                isProfileValid: true,
                canEditProfile: true,
            });
        });

        it("returns an invalid profile the administrator can edit for empty contact details", async () => {
            // Arrange
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("ProfileGate Admin Org"),
                concedentName: uniqueName("ProfileGate Admin Conc"),
                signInAsConcedent: true,
            });

            // Act
            const result = await getConcedentProfileGate(organizationId);

            // Assert
            expect(result).toEqual({
                isProfileValid: false,
                canEditProfile: true,
            });
        });

        it("returns an invalid profile an officer cannot edit for empty contact details", async () => {
            // Arrange
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("ProfileGate Officer Org"),
                concedentName: uniqueName("ProfileGate Officer Conc"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act
            const result = await getConcedentProfileGate(organizationId);

            // Assert
            expect(result).toEqual({
                isProfileValid: false,
                canEditProfile: false,
            });
        });
    });

    describe("failure", () => {
        it("rejects an employee of another concedent", async () => {
            // Arrange
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("ProfileGate Target Org"),
                concedentName: uniqueName("ProfileGate Target Conc"),
            });
            await createConcedent({
                organizationName: uniqueName("ProfileGate Other Org"),
                concedentName: uniqueName("ProfileGate Other Conc"),
                signInAsConcedent: true,
            });

            // Act
            const gate = getConcedentProfileGate(organizationId);

            // Assert
            await expect(gate).rejects.toThrow();
        });
    });
});
