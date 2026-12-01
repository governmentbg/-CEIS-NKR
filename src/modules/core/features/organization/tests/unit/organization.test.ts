import { describe, expect, it } from "vitest";
import { organizationStatus } from "@/building-blocks/domain/organization-status";
import { OrganizationType } from "@/building-blocks/domain/organization-type";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import {
    type CreateOrganizationInput,
    Organization,
    OrganizationNameMaxLength,
} from "../../domain/organization";

function buildOrganization(
    overrides: Partial<CreateOrganizationInput> = {},
): Organization {
    const result = Organization.create({
        name: "Initial Name",
        contactPersonEmail: "owner@example.test",
        organizationType: OrganizationType.Concedent,
        ...overrides,
    });

    expectSuccessResult(result);

    return result.value;
}

describe("Organization.create", () => {
    describe("success", () => {
        it("sets slug equal to the generated id", () => {
            // Arrange
            const name = "Acme Concedent";
            const contactPersonEmail = "owner@example.test";
            const organizationType = OrganizationType.Concedent;

            // Act
            const result = Organization.create({
                name,
                contactPersonEmail,
                organizationType,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.slug).toBe(result.value.id);
            expect(result.value.name).toBe(name);
            expect(result.value.organizationType).toBe(organizationType);
            expect(result.value.status).toBe(organizationStatus.active);
        });

        it("accepts a name longer than 50 characters", () => {
            // Arrange
            const name =
                "Министерство на регионалното развитие и благоустройството";

            // Act
            const result = Organization.create({
                name,
                contactPersonEmail: "owner@example.test",
                organizationType: OrganizationType.Concedent,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.name).toBe(name);
        });
    });

    describe("failure", () => {
        it("rejects an empty name with a required-validation error", () => {
            // Arrange
            const emptyName = "   ";

            // Act
            const result = Organization.create({
                name: emptyName,
                contactPersonEmail: "owner@example.test",
                organizationType: OrganizationType.Concedent,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["name"]],
            });
        });
    });
});

describe("Organization.updateName", () => {
    describe("success", () => {
        it("trims the name", () => {
            // Arrange
            const trimmedName = "New Name";
            const organization = buildOrganization({ name: "Old Name" });

            // Act
            const result = organization.updateName(`  ${trimmedName}  `);

            // Assert
            expectSuccessResult(result);
            expect(organization.name).toBe(trimmedName);
        });

        it("records the outgoing name in nameHistory, using createdAt as fromDate for the first rename", () => {
            // Arrange
            const createdAt = new Date("2020-01-01T00:00:00.000Z");
            const oldName = "Old Name";
            const newName = "New Name";
            const organization = new Organization({
                id: "44444444-4444-7444-8444-444444444444",
                name: oldName,
                slug: "acme-slug",
                metadata: null,
                contactPersonEmail: "owner@example.test",
                organizationType: OrganizationType.Concedent,
                status: organizationStatus.active,
                nameHistory: [],
                createdAt,
            });
            const beforeUpdate = new Date();

            // Act
            const result = organization.updateName(newName);

            // Assert
            expectSuccessResult(result);
            expect(organization.nameHistory).toHaveLength(1);
            const [entry] = organization.nameHistory;
            expect(entry?.oldName).toBe(oldName);
            expect(entry?.fromDate).toEqual(createdAt);
            expect(entry?.toDate.getTime()).toBeGreaterThanOrEqual(
                beforeUpdate.getTime(),
            );
        });

        it("chains fromDate from the previous entry's toDate on a second rename", () => {
            // Arrange
            const organization = buildOrganization({ name: "First Name" });
            const firstUpdate = organization.updateName("Second Name");
            expectSuccessResult(firstUpdate);
            const firstEntryToDate = organization.nameHistory[0]?.toDate;

            // Act
            const result = organization.updateName("Third Name");

            // Assert
            expectSuccessResult(result);
            expect(organization.nameHistory).toHaveLength(2);
            expect(organization.nameHistory[0]?.oldName).toBe("Second Name");
            expect(organization.nameHistory[0]?.fromDate).toEqual(
                firstEntryToDate,
            );
            expect(organization.nameHistory[1]?.oldName).toBe("First Name");
        });

        it("does not record a history entry when the trimmed name is unchanged", () => {
            // Arrange
            const name = "Stable Name";
            const organization = buildOrganization({ name });

            // Act
            const result = organization.updateName(`  ${name}  `);

            // Assert
            expectSuccessResult(result);
            expect(organization.nameHistory).toHaveLength(0);
        });
    });

    describe("failure", () => {
        it("rejects an empty name with a required-validation error", () => {
            // Arrange
            const organization = buildOrganization({ name: "Old Name" });
            const emptyName = "   ";

            // Act
            const result = organization.updateName(emptyName);

            // Assert
            expectFailureResult(result);
            expect(organization.name).toBe("Old Name");
        });

        it("rejects a name that exceeds the max length", () => {
            // Arrange
            const organization = buildOrganization({ name: "Old Name" });
            const tooLongName = "x".repeat(OrganizationNameMaxLength + 1);

            // Act
            const result = organization.updateName(tooLongName);

            // Assert
            expectFailureResult(result);
            expect(organization.name).toBe("Old Name");
        });
    });
});

describe("Organization.updateStatus", () => {
    describe("success", () => {
        it("blocks a concedent organization", () => {
            // Arrange
            const organization = buildOrganization({
                organizationType: OrganizationType.Concedent,
            });
            const newStatus = organizationStatus.blocked;

            // Act
            const result = organization.updateStatus(newStatus);

            // Assert
            expectSuccessResult(result);
            expect(organization.status).toBe(newStatus);
        });

        it("re-activates a blocked concedent organization", () => {
            // Arrange
            const organization = buildOrganization({
                organizationType: OrganizationType.Concedent,
            });
            const blockResult = organization.updateStatus(
                organizationStatus.blocked,
            );
            expectSuccessResult(blockResult);
            const newStatus = organizationStatus.active;

            // Act
            const result = organization.updateStatus(newStatus);

            // Assert
            expectSuccessResult(result);
            expect(organization.status).toBe(newStatus);
        });
    });

    describe("failure", () => {
        it("rejects updating the status of a non-concedent organization", () => {
            // Arrange
            const organization = buildOrganization({
                organizationType: OrganizationType.SystemAdmin,
            });

            // Act
            const result = organization.updateStatus(
                organizationStatus.blocked,
            );

            // Assert
            expectFailureResult(result);
            expect(organization.status).toBe(organizationStatus.active);
        });
    });
});
