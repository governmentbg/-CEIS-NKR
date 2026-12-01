import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import type { ListQueryParams } from "@/building-blocks/domain/pagination";

/**
 * The concession statuses the public register may show. A concession reaches one
 * of these only once its award notice has been published; DRAFT and
 * PENDING_PUBLICATION precede publication, so their data must never appear here.
 * Declared locally rather than imported from the concessions module: this module
 * reads the published registry, so the set it exposes is part of its own
 * contract with the public rather than a detail borrowed from the workspace.
 */
export const PublicConcessionStatus = {
    Open: "OPEN",
    Terminated: "TERMINATED",
} as const;

export type PublicConcessionStatus =
    (typeof PublicConcessionStatus)[keyof typeof PublicConcessionStatus];

export const publicConcessionStatuses = Object.values(PublicConcessionStatus);

export function isPublicConcessionStatus(
    value: string,
): value is PublicConcessionStatus {
    return publicConcessionStatuses.includes(value as PublicConcessionStatus);
}

/**
 * The seven values of the official Lot ID's `S` digit. Wider than the procedures
 * register's two: a procedure classifies a concession as works or services and
 * nothing else, while a concession created directly under a special law carries
 * that law's own subject.
 */
export const PublicConcessionSubjectType = {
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

export type PublicConcessionSubjectType =
    (typeof PublicConcessionSubjectType)[keyof typeof PublicConcessionSubjectType];

export const publicConcessionSubjectTypes = Object.values(
    PublicConcessionSubjectType,
);

export function isPublicConcessionSubjectType(
    value: string,
): value is PublicConcessionSubjectType {
    return publicConcessionSubjectTypes.includes(
        value as PublicConcessionSubjectType,
    );
}

export const PublicConcessionLaw = {
    Zk: "ZK",
    Zuchk: "ZUCHK",
    Zpb: "ZPB",
    Zv: "ZV",
} as const;

export type PublicConcessionLaw =
    (typeof PublicConcessionLaw)[keyof typeof PublicConcessionLaw];

export const publicConcessionLaws = Object.values(PublicConcessionLaw);

export function isPublicConcessionLaw(
    value: string,
): value is PublicConcessionLaw {
    return publicConcessionLaws.includes(value as PublicConcessionLaw);
}

/**
 * The kind of concession as the register presents it: the concedent's own type,
 * or "joint" when two concedents granted it together (чл. 17, ал. 6 ЗК).
 */
export const ConcessionKind = {
    State: "state",
    Municipal: "municipal",
    Joint: "joint",
} as const;

export type ConcessionKind =
    (typeof ConcessionKind)[keyof typeof ConcessionKind];

export const concessionKinds = Object.values(ConcessionKind);

export function isValidConcessionKind(value: string): value is ConcessionKind {
    return concessionKinds.includes(value as ConcessionKind);
}

export function toConcessionKind(
    concedentType: ConcedentType,
    isJointConcession: boolean,
): ConcessionKind {
    return isJointConcession ? ConcessionKind.Joint : concedentType;
}

/** Columns the register can be sorted by (validated against URL input). */
export type PublicConcessionSortColumn =
    | "openedAt"
    | "publicationNumber"
    | "concessionName"
    | "status";

/**
 * The criteria the register filters by, on top of its base visibility rule.
 * Every field is optional: by default no criterion is selected and the whole
 * published register is listed.
 */
export type PublicConcessionFilterCriteria = {
    readonly publicationNumber?: string;
    readonly concessionName?: string;
    readonly concedentName?: string;
    readonly concessionaireName?: string;
    readonly concessionKinds?: readonly ConcessionKind[];
    readonly subjectTypes?: readonly PublicConcessionSubjectType[];
    readonly statuses?: readonly PublicConcessionStatus[];
    readonly districtIds?: readonly string[];
    readonly municipalityIds?: readonly string[];
    readonly settlementIds?: readonly string[];
    /** Tri-state: omitted means both sides of the threshold. */
    readonly isAboveEuropeanThreshold?: boolean;
    /** Tri-state: omitted means both concessions with and without a procedure. */
    readonly hasRelatedProcedure?: boolean;
    readonly openedFrom?: Date;
    readonly openedTo?: Date;
    readonly contractSignedFrom?: Date;
    readonly contractSignedTo?: Date;
    readonly contractStartsFrom?: Date;
    readonly contractStartsTo?: Date;
    readonly terminatedFrom?: Date;
    readonly terminatedTo?: Date;
};

export type PublicConcessionRegisterQuery =
    ListQueryParams<PublicConcessionSortColumn> &
        PublicConcessionFilterCriteria;

/**
 * Upper bound on the rows a single export may produce. The export re-runs the
 * register's query without pagination, so an unfiltered register would
 * otherwise grow into an unbounded query and an unbounded response.
 */
export const publicConcessionExportRowLimit = 10_000;
