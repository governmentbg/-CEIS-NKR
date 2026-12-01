import {
    ConcessionLaw,
    type SpecialConcessionLaw,
} from "@/building-blocks/domain/concession-law";

// The subject of a concession is wider than a procedure's: it carries the seven
// values of the official Lot ID's `S` digit (ДТС §9.2.2.4). Use and
// NaturalResources ship for numbering fidelity and have no selectable path
// today. The string values match the Prisma `ConcessionSubjectKind` enum, which
// carries a different name only because `ConcessionSubjectType` is already taken
// in the schema by the procedures module.
//
// The Legacy* values mirror the procedures module's legacy subjects 1:1 and
// classify ЗК concessions awarded under laws since repealed. They are kept apart
// from Use rather than folded into it, so legacy subjects stay distinguishable
// (docs/adr/migration/migration-0002-legacy-data-migration.md).
export const ConcessionSubjectType = {
    Construction: "CONSTRUCTION",
    Services: "SERVICES",
    Use: "USE",
    MineralWater: "MINERAL_WATER",
    SeaBeach: "SEA_BEACH",
    UndergroundResources: "UNDERGROUND_RESOURCES",
    NaturalResources: "NATURAL_RESOURCES",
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

// The subject a ЗК concession copies from its procedure, or chooses under
// Приложение № 4: works, services, or one of the legacy subjects a migrated
// record may hold.
export const ProcedureConcessionSubjectType = {
    Construction: ConcessionSubjectType.Construction,
    Services: ConcessionSubjectType.Services,
    LegacyUseZk2018: ConcessionSubjectType.LegacyUseZk2018,
    LegacyConstructionZk2006: ConcessionSubjectType.LegacyConstructionZk2006,
    LegacyServicesZk2006: ConcessionSubjectType.LegacyServicesZk2006,
    LegacySpecialUseStatePropertyZk1995:
        ConcessionSubjectType.LegacySpecialUseStatePropertyZk1995,
    LegacySpecialUseMunicipalPropertyZos:
        ConcessionSubjectType.LegacySpecialUseMunicipalPropertyZos,
} as const;

export type ProcedureConcessionSubjectType =
    (typeof ProcedureConcessionSubjectType)[keyof typeof ProcedureConcessionSubjectType];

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

// Each special law admits exactly one subject, so it is derived rather than
// chosen. ЗК is absent: its subject comes from the procedure.
const specialLawSubjectTypes: Readonly<
    Record<SpecialConcessionLaw, ConcessionSubjectType>
> = {
    [ConcessionLaw.Zuchk]: ConcessionSubjectType.SeaBeach,
    [ConcessionLaw.Zpb]: ConcessionSubjectType.UndergroundResources,
    [ConcessionLaw.Zv]: ConcessionSubjectType.MineralWater,
};

export function getSpecialLawSubjectType(
    law: SpecialConcessionLaw,
): ConcessionSubjectType {
    return specialLawSubjectTypes[law];
}

export function isValidConcessionSubjectType(
    value: string,
): value is ConcessionSubjectType {
    return Object.values(ConcessionSubjectType).includes(
        value as ConcessionSubjectType,
    );
}
