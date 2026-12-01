export const ConstructionSubType = {
    NewBuild: "new_build",
    Reconstruction: "reconstruction",
    Maintenance: "maintenance",
    Services101: "services_10_1",
    SocialAnnex3: "social_annex3",
    Business: "business",
} as const;

export type ConstructionSubType =
    (typeof ConstructionSubType)[keyof typeof ConstructionSubType];

export function isValidConstructionSubType(
    value: string,
): value is ConstructionSubType {
    return Object.values(ConstructionSubType).includes(
        value as ConstructionSubType,
    );
}
