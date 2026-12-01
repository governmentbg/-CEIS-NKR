export const ConcessionSubjectType = {
    Construction: "CONSTRUCTION",
    Services: "SERVICES",
    LegacyUseZk2018: "LEGACY_USE_ZK_2018",
    LegacyConstructionZk2006: "LEGACY_CONSTRUCTION_ZK_2006",
    LegacyServicesZk2006: "LEGACY_SERVICES_ZK_2006",
    LegacySpecialUseStatePropertyZk1995:
        "LEGACY_SPECIAL_USE_STATE_PROPERTY_ZK_1995",
    LegacySpecialUseMunicipalPropertyZos:
        "LEGACY_SPECIAL_USE_MUNICIPAL_PROPERTY_ZOS",
} as const;

export type ConcessionSubjectType =
    (typeof ConcessionSubjectType)[keyof typeof ConcessionSubjectType];

const legacyConcessionSubjectTypes: ReadonlySet<ConcessionSubjectType> =
    new Set([
        ConcessionSubjectType.LegacyUseZk2018,
        ConcessionSubjectType.LegacyConstructionZk2006,
        ConcessionSubjectType.LegacyServicesZk2006,
        ConcessionSubjectType.LegacySpecialUseStatePropertyZk1995,
        ConcessionSubjectType.LegacySpecialUseMunicipalPropertyZos,
    ]);

export function isLegacyConcessionSubjectType(
    value: ConcessionSubjectType,
): boolean {
    return legacyConcessionSubjectTypes.has(value);
}

export function isValidConcessionSubjectType(
    value: string,
): value is ConcessionSubjectType {
    return Object.values(ConcessionSubjectType).includes(
        value as ConcessionSubjectType,
    );
}
