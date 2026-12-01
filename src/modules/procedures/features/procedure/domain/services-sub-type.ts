export const ServicesSubType = {
    Construction723: "construction_7_2_3",
    SocialAnnex3: "social_annex3",
    Business: "business",
} as const;

export type ServicesSubType =
    (typeof ServicesSubType)[keyof typeof ServicesSubType];

export function isValidServicesSubType(
    value: string,
): value is ServicesSubType {
    return Object.values(ServicesSubType).includes(value as ServicesSubType);
}
