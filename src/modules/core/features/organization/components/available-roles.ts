import "server-only";

import { type Keyword, str } from "@/building-blocks/application/localization";
import {
    roleNamesByOrganizationType,
    splitRoleValue,
} from "@/building-blocks/infrastructure/authorization";
import { organizationReadOnlyRepository } from "../infrastructure/organization-read-only-repository";

export type AvailableRole = {
    readonly value: string;
    readonly labelKeyword: Keyword;
};

const roleLabelKeywords: Record<string, Keyword> = {
    systemGlobalAdministrator: str.core.roles.systemGlobalAdministrator,
    systemModerator: str.core.roles.systemModerator,
    organizationAdministrator: str.core.roles.organizationAdministrator,
    organizationOfficer: str.core.roles.organizationOfficer,
};

// Renders a stored role value (a comma-separated list of role names) into a
// localized, human-readable label. Unknown roles fall back to their raw value.
export function getRoleLabel(
    role: string | null,
    availableRoles: readonly AvailableRole[],
    t: (keyword: Keyword) => string,
): string {
    if (!role) {
        return "-";
    }
    return splitRoleValue(role)
        .map((value) => {
            const match = availableRoles.find((a) => a.value === value);
            return match ? t(match.labelKeyword) : value;
        })
        .join(", ");
}

// The assignable roles depend on the type of the organization being managed, not
// on the caller's own organization: a system administrator managing a concedent
// must see the concedent roles, never the system ones.
export async function getAvailableRoles(
    organizationId: string,
): Promise<readonly AvailableRole[]> {
    const organizationType =
        await organizationReadOnlyRepository.findOrganizationTypeById(
            organizationId,
        );

    if (!organizationType) {
        return [];
    }

    return Object.entries(roleNamesByOrganizationType[organizationType]).map(
        ([key, value]) => ({
            value,
            labelKeyword:
                (roleLabelKeywords[key] as Keyword | undefined) ??
                (value as Keyword),
        }),
    );
}
