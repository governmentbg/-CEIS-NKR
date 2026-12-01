import { describe, expect, it } from "vitest";

import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { organizationReadOnlyRepository } from "../../infrastructure/organization-read-only-repository";

describe("findProfileById", () => {
    describe("success", () => {
        it("returns a single current-name entry for an organization that was never renamed", async () => {
            // Arrange
            const organizationName = uniqueName("Cedarville Municipality");
            const { organizationId } = await createConcedent({
                organizationName,
                concedentName: uniqueName("Cedarville Roads Concedent"),
            });

            // Act
            const profile =
                await organizationReadOnlyRepository.findProfileById(
                    organizationId,
                );

            // Assert
            expect(profile?.name).toBe(organizationName);
            expect(profile?.nameHistory).toHaveLength(1);
            expect(profile?.nameHistory[0]).toMatchObject({
                name: organizationName,
                toDate: null,
            });
        });

        it("returns null for an organization that does not exist", async () => {
            // Arrange
            const missingOrganizationId =
                "00000000-0000-7000-8000-000000000003";

            // Act
            const profile =
                await organizationReadOnlyRepository.findProfileById(
                    missingOrganizationId,
                );

            // Assert
            expect(profile).toBeNull();
        });
    });
});
