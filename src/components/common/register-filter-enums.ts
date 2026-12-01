/**
 * Mirrors the enums the public procedures/concessions registers filter by,
 * which a shared "use client" component may not import (see the module
 * boundary and `next/headers` bundling notes on `concession-status-badge-config.ts`).
 * Each is tied to its real declaration by a compile-time check in the
 * consuming module's own search-fields component, so adding a value there
 * fails the build until this mirror gains it too.
 */

export const ConcessionKind = {
    State: "state",
    Municipal: "municipal",
    Joint: "joint",
} as const;

export type ConcessionKind =
    (typeof ConcessionKind)[keyof typeof ConcessionKind];

export const concessionKinds = Object.values(ConcessionKind);

export const PublicProcedureType = {
    Open: "OPEN",
    CompetitiveNegotiation: "COMPETITIVE_NEGOTIATION",
    CompetitiveDialogue: "COMPETITIVE_DIALOGUE",
    SocialSpecific: "SOCIAL_SPECIFIC",
} as const;

export type PublicProcedureType =
    (typeof PublicProcedureType)[keyof typeof PublicProcedureType];

export const publicProcedureTypes = Object.values(PublicProcedureType);

export const PublicProcedureStatus = {
    Open: "OPEN",
    Suspended: "SUSPENDED",
    Completed: "COMPLETED",
    Terminated: "TERMINATED",
} as const;

export type PublicProcedureStatus =
    (typeof PublicProcedureStatus)[keyof typeof PublicProcedureStatus];

export const publicProcedureStatuses = Object.values(PublicProcedureStatus);

/** Mirrors the procedures register's PublicConcessionSubjectType. */
export const ProcedureSubjectType = {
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

export type ProcedureSubjectType =
    (typeof ProcedureSubjectType)[keyof typeof ProcedureSubjectType];

const legacySubjectTypes: ReadonlySet<string> = new Set([
    ProcedureSubjectType.LegacyUseZk2018,
    ProcedureSubjectType.LegacyConstructionZk2006,
    ProcedureSubjectType.LegacyServicesZk2006,
    ProcedureSubjectType.LegacySpecialUseStatePropertyZk1995,
    ProcedureSubjectType.LegacySpecialUseMunicipalPropertyZos,
]);

export const currentProcedureSubjectTypes = Object.values(
    ProcedureSubjectType,
).filter((value) => !legacySubjectTypes.has(value));

/** Mirrors the concessions register's PublicConcessionSubjectType. */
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

export const currentConcessionSubjectTypes = Object.values(
    ConcessionSubjectType,
).filter((value) => !legacySubjectTypes.has(value));

export const PublicProcedureBatchStatus = {
    Open: "OPEN",
    Closed: "CLOSED",
} as const;

export type PublicProcedureBatchStatus =
    (typeof PublicProcedureBatchStatus)[keyof typeof PublicProcedureBatchStatus];

export const publicProcedureBatchStatuses = Object.values(
    PublicProcedureBatchStatus,
);

export const PublicConcessionStatus = {
    Open: "OPEN",
    Terminated: "TERMINATED",
} as const;

export type PublicConcessionStatus =
    (typeof PublicConcessionStatus)[keyof typeof PublicConcessionStatus];

export const publicConcessionStatuses = Object.values(PublicConcessionStatus);
