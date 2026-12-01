export const OrganizationType = {
    SystemAdmin: "SystemAdmin",
    Concedent: "Concedent",
} as const;

export type OrganizationType =
    (typeof OrganizationType)[keyof typeof OrganizationType];
