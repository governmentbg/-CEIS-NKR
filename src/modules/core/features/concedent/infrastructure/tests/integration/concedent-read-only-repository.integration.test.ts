import { describe, expect, it } from "vitest";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { expectSuccessResult } from "@/tests/default-assertions";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { updateConcedentAsAdminAction } from "../../../application/update-concedent-as-admin/update-concedent-as-admin.action";
import { ConcedentContactDetailsType } from "../../../domain/concedent-contact-details-type";
import {
    buildContactDetailsInput,
    createConcedent,
    validDistrictId,
    validServiceName,
} from "../../../tests/integration/concedent-initial-data-factory";
import { concedentReadOnlyRepository } from "../../concedent-read-only-repository";

describe("findProfileById", () => {
    describe("success", () => {
        it("returns the core data and both contact sections", async () => {
            // Arrange
            const organizationName = "Seaview Municipality";
            const concedentName = "Seaview Roads Concedent";
            const { concedentId } = await createConcedent({
                organizationName,
                concedentName,
            });
            await signInAsSeededSystemAdministrator();
            const updateResult = await updateConcedentAsAdminAction({
                concedentId,
                organizationName,
                concedentName,
                contactDetails: [
                    buildContactDetailsInput(
                        ConcedentContactDetailsType.Concedent,
                    ),
                    buildContactDetailsInput(
                        ConcedentContactDetailsType.Service,
                    ),
                ],
            });
            expectSuccessResult(updateResult);

            // Act
            const profile =
                await concedentReadOnlyRepository.findProfileById(concedentId);

            // Assert
            expect(profile?.id).toBe(concedentId);
            expect(profile?.organizationName).toBe(organizationName);
            expect(profile?.concedentName).toBe(concedentName);
            expect(profile?.concedentContact?.districtId).toBe(validDistrictId);
            expect(profile?.concedentContact?.serviceName).toBeNull();
            expect(profile?.serviceContact?.districtId).toBe(validDistrictId);
            expect(profile?.serviceContact?.serviceName).toBe(validServiceName);
        });

        it("returns null for a concedent that does not exist", async () => {
            // Arrange
            const missingConcedentId = "00000000-0000-7000-8000-000000000000";

            // Act
            const profile =
                await concedentReadOnlyRepository.findProfileById(
                    missingConcedentId,
                );

            // Assert
            expect(profile).toBeNull();
        });

        it("chains the concedent name history across renames and leaves the organization name history at its single current entry", async () => {
            // Arrange
            const originalConcedentName = uniqueName("Brookside Concedent");
            const renamedConcedentName = uniqueName(
                "Brookside Roads Authority",
            );
            const organizationName = uniqueName("Brookside Municipality");
            const { concedentId } = await createConcedent({
                organizationName,
                concedentName: originalConcedentName,
            });
            await signInAsSeededSystemAdministrator();
            const updateResult = await updateConcedentAsAdminAction({
                concedentId,
                organizationName,
                concedentName: renamedConcedentName,
                contactDetails: [
                    buildContactDetailsInput(
                        ConcedentContactDetailsType.Concedent,
                    ),
                    buildContactDetailsInput(
                        ConcedentContactDetailsType.Service,
                    ),
                ],
            });
            expectSuccessResult(updateResult);

            // Act
            const profile =
                await concedentReadOnlyRepository.findProfileById(concedentId);

            // Assert
            expect(profile?.concedentNameHistory).toHaveLength(2);
            expect(profile?.concedentNameHistory[0]).toMatchObject({
                name: renamedConcedentName,
                toDate: null,
            });
            expect(profile?.concedentNameHistory[1]).toMatchObject({
                name: originalConcedentName,
            });
            expect(profile?.organizationNameHistory).toHaveLength(1);
            expect(profile?.organizationNameHistory[0]).toMatchObject({
                name: organizationName,
                toDate: null,
            });
        });
    });
});

describe("findProfileByOrganizationId", () => {
    describe("success", () => {
        it("returns the profile for the owning organization", async () => {
            // Arrange
            const organizationName = "Pinewood Municipality";
            const { concedentId, organizationId } = await createConcedent({
                organizationName,
                concedentName: "Pinewood Roads Concedent",
            });

            // Act
            const profile =
                await concedentReadOnlyRepository.findProfileByOrganizationId(
                    organizationId,
                );

            // Assert
            expect(profile?.id).toBe(concedentId);
            expect(profile?.organizationId).toBe(organizationId);
            expect(profile?.organizationName).toBe(organizationName);
        });

        it("returns null for an organization without a concedent", async () => {
            // Arrange
            const missingOrganizationId =
                "00000000-0000-7000-8000-000000000001";

            // Act
            const profile =
                await concedentReadOnlyRepository.findProfileByOrganizationId(
                    missingOrganizationId,
                );

            // Assert
            expect(profile).toBeNull();
        });
    });
});

describe("findOrganizationNameAndTypeByOrganizationId", () => {
    describe("success", () => {
        it("returns the current organization name and concedent type for the owning organization", async () => {
            // Arrange
            const organizationName = uniqueName("Elmwood Municipality");
            const concedentType = ConcedentType.Municipal;
            const { organizationId } = await createConcedent({
                organizationName,
                concedentName: uniqueName("Elmwood Roads Concedent"),
                concedentType,
            });

            // Act
            const result =
                await concedentReadOnlyRepository.findOrganizationNameAndTypeByOrganizationId(
                    organizationId,
                );

            // Assert
            expect(result?.organizationName).toBe(organizationName);
            expect(result?.concedentType).toBe(concedentType);
        });

        it("returns null for an organization without a concedent", async () => {
            // Arrange
            const missingOrganizationId =
                "00000000-0000-7000-8000-000000000002";

            // Act
            const result =
                await concedentReadOnlyRepository.findOrganizationNameAndTypeByOrganizationId(
                    missingOrganizationId,
                );

            // Assert
            expect(result).toBeNull();
        });
    });
});

describe("findOrganizationIdsByNameAndType", () => {
    describe("success", () => {
        it("name-only match: returns only the organizationId matching the name search", async () => {
            // Arrange
            const organizationNameA = uniqueName("Riverside Municipality");
            const { organizationId: organizationIdA } = await createConcedent({
                organizationName: organizationNameA,
                concedentName: uniqueName("Riverside Roads Concedent"),
            });
            const { organizationId: organizationIdB } = await createConcedent({
                organizationName: uniqueName("Hillcrest Municipality"),
                concedentName: uniqueName("Hillcrest Roads Concedent"),
            });

            // Act
            const result =
                await concedentReadOnlyRepository.findOrganizationIdsByNameAndType(
                    organizationNameA,
                    undefined,
                );

            // Assert
            expect(result).toContain(organizationIdA);
            expect(result).not.toContain(organizationIdB);
        });

        it("type-only match: returns only organizationIds matching the type filter", async () => {
            // Arrange
            const { organizationId: stateOrganizationId } =
                await createConcedent({
                    organizationName: uniqueName("Ashford Region"),
                    concedentName: uniqueName("Ashford Region Concedent"),
                    concedentType: ConcedentType.State,
                });
            const { organizationId: municipalOrganizationId } =
                await createConcedent({
                    organizationName: uniqueName("Ashford Town"),
                    concedentName: uniqueName("Ashford Town Concedent"),
                    concedentType: ConcedentType.Municipal,
                });

            // Act
            const result =
                await concedentReadOnlyRepository.findOrganizationIdsByNameAndType(
                    undefined,
                    [ConcedentType.State],
                );

            // Assert
            expect(result).toContain(stateOrganizationId);
            expect(result).not.toContain(municipalOrganizationId);
        });

        it("name and type both applied (AND): includes only the concedent matching both, excluding name-only and type-only matches", async () => {
            // Arrange
            const nameFilterTerm = uniqueName("Oakridge Authority");
            const targetType = ConcedentType.State;
            const { organizationId: nameOnlyOrganizationId } =
                await createConcedent({
                    organizationName: `${nameFilterTerm} North`,
                    concedentName: uniqueName("Oakridge North Concedent"),
                    concedentType: ConcedentType.Municipal,
                });
            const { organizationId: typeOnlyOrganizationId } =
                await createConcedent({
                    organizationName: uniqueName("Meadowbrook Authority"),
                    concedentName: uniqueName("Meadowbrook Concedent"),
                    concedentType: targetType,
                });
            const { organizationId: bothMatchOrganizationId } =
                await createConcedent({
                    organizationName: `${nameFilterTerm} South`,
                    concedentName: uniqueName("Oakridge South Concedent"),
                    concedentType: targetType,
                });

            // Act
            const result =
                await concedentReadOnlyRepository.findOrganizationIdsByNameAndType(
                    nameFilterTerm,
                    [targetType],
                );

            // Assert
            expect(result).toContain(bothMatchOrganizationId);
            expect(result).not.toContain(nameOnlyOrganizationId);
            expect(result).not.toContain(typeOnlyOrganizationId);
        });

        it("neither given: returns every organizationId unfiltered, including a freshly-created concedent", async () => {
            // Arrange
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Fernwood Municipality"),
                concedentName: uniqueName("Fernwood Roads Concedent"),
            });

            // Act
            const result =
                await concedentReadOnlyRepository.findOrganizationIdsByNameAndType(
                    undefined,
                    undefined,
                );

            // Assert
            expect(result).toContain(organizationId);
        });
    });
});
