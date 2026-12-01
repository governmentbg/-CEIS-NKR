// Restated rather than imported: the concession cannot reach the procedures
// module's enums, and it stores what a procedure handed over as plain strings.
export const ConcessionConstructionSubType = {
    NewBuild: "new_build",
    Reconstruction: "reconstruction",
    Maintenance: "maintenance",
    Services101: "services_10_1",
    SocialAnnex3: "social_annex3",
    Business: "business",
} as const;

export type ConcessionConstructionSubType =
    (typeof ConcessionConstructionSubType)[keyof typeof ConcessionConstructionSubType];

export const ConcessionServicesSubType = {
    Construction723: "construction_7_2_3",
    SocialAnnex3: "social_annex3",
    Business: "business",
} as const;

export type ConcessionServicesSubType =
    (typeof ConcessionServicesSubType)[keyof typeof ConcessionServicesSubType];
