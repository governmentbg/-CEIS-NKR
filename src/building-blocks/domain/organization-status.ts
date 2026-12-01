export const organizationStatus = {
    active: "active",
    blocked: "blocked",
} as const;

export type OrganizationStatus =
    (typeof organizationStatus)[keyof typeof organizationStatus];

export function isValidOrganizationStatus(
    value: string,
): value is OrganizationStatus {
    return Object.values(organizationStatus).includes(
        value as OrganizationStatus,
    );
}
