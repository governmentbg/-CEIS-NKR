import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));
vi.mock("../../infrastructure/organization-repository", () => ({
    organizationRepository: {
        findById: vi.fn(),
        update: vi.fn(),
    },
}));

import { OrganizationType } from "@/building-blocks/domain/organization-type";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    commitOrganizationRename,
    prepareOrganizationRename,
} from "../../application/update-organization-profile/update-organization-profile";
import { Organization } from "../../domain/organization";
import { organizationRepository } from "../../infrastructure/organization-repository";

const findByIdMock = vi.mocked(organizationRepository.findById);
const updateMock = vi.mocked(organizationRepository.update);

const organizationId = "11111111-1111-7111-8111-111111111111";
const newName = "Община Нова";

function buildOrganization(): Organization {
    const result = Organization.create({
        name: "Община Стара",
        contactPersonEmail: "officer@example.com",
        organizationType: OrganizationType.Concedent,
    });
    expectSuccessResult(result);

    return result.value;
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("prepareOrganizationRename", () => {
    describe("success", () => {
        it("returns the organization renamed to the requested name", async () => {
            // Arrange
            const organization = buildOrganization();
            findByIdMock.mockResolvedValue(organization);

            // Act
            const result = await prepareOrganizationRename({
                name: newName,
                organizationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toBe(organization);
            expect(organization.name).toBe(newName);
        });
    });

    describe("failure", () => {
        it("reports not-found when the organization does not exist", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            const result = await prepareOrganizationRename({
                name: newName,
                organizationId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.resource).toBe(organizationId);
        });

        it("returns the domain failure when the new name is rejected", async () => {
            // Arrange
            const blankName = "   ";
            const organization = buildOrganization();
            const originalName = organization.name;
            findByIdMock.mockResolvedValue(organization);

            // Act
            const result = await prepareOrganizationRename({
                name: blankName,
                organizationId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(organization.name).toBe(originalName);
            expect(updateMock).not.toHaveBeenCalled();
        });
    });
});

describe("commitOrganizationRename", () => {
    describe("success", () => {
        it("persists the renamed organization", async () => {
            // Arrange
            const organization = buildOrganization();

            // Act
            await commitOrganizationRename(organization);

            // Assert
            expect(updateMock).toHaveBeenCalledWith(organization);
        });
    });
});
