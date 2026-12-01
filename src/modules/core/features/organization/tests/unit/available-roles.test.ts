import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => {
        const { OrganizationType } = await import(
            "@/building-blocks/domain/organization-type"
        );

        return {
            ...(await importOriginal<
                typeof import("@/building-blocks/infrastructure/authorization")
            >()),
            roleNamesByOrganizationType: {
                [OrganizationType.Concedent]: {
                    organizationAdministrator: "organizationAdministrator",
                    customRole: "customRole",
                },
            },
        };
    },
);
vi.mock("../../infrastructure/organization-read-only-repository", () => ({
    organizationReadOnlyRepository: {
        findOrganizationTypeById: vi.fn(),
    },
}));

import { str } from "@/building-blocks/application/localization";
import { OrganizationType } from "@/building-blocks/domain/organization-type";
import {
    type AvailableRole,
    getAvailableRoles,
    getRoleLabel,
} from "../../components/available-roles";
import { organizationReadOnlyRepository } from "../../infrastructure/organization-read-only-repository";

const findOrganizationTypeMock = vi.mocked(
    organizationReadOnlyRepository.findOrganizationTypeById,
);

const organizationId = "11111111-1111-7111-8111-111111111111";
const translate = (keyword: string) => `translated:${keyword}`;

const availableRoles: readonly AvailableRole[] = [
    {
        value: "organizationAdministrator",
        labelKeyword: str.core.roles.organizationAdministrator,
    },
];

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getRoleLabel", () => {
    describe("success", () => {
        it("renders a dash when the role is not stored", () => {
            // Arrange
            const role = null;

            // Act
            const label = getRoleLabel(role, availableRoles, translate);

            // Assert
            expect(label).toBe("-");
        });

        it("translates known roles and keeps the raw value of unknown ones", () => {
            // Arrange
            const role = "organizationAdministrator,legacyRole";

            // Act
            const label = getRoleLabel(role, availableRoles, translate);

            // Assert
            expect(label).toBe(
                `translated:${str.core.roles.organizationAdministrator}, legacyRole`,
            );
        });
    });
});

describe("getAvailableRoles", () => {
    describe("success", () => {
        it("returns no roles when the organization does not exist", async () => {
            // Arrange
            findOrganizationTypeMock.mockResolvedValue(null);

            // Act
            const roles = await getAvailableRoles(organizationId);

            // Assert
            expect(roles).toEqual([]);
        });

        it("maps the roles of the organization type to their localisation keywords", async () => {
            // Arrange
            findOrganizationTypeMock.mockResolvedValue(
                OrganizationType.Concedent,
            );

            // Act
            const roles = await getAvailableRoles(organizationId);

            // Assert
            expect(findOrganizationTypeMock).toHaveBeenCalledWith(
                organizationId,
            );
            expect(roles).toEqual([
                {
                    value: "organizationAdministrator",
                    labelKeyword: str.core.roles.organizationAdministrator,
                },
                { value: "customRole", labelKeyword: "customRole" },
            ]);
        });
    });
});
