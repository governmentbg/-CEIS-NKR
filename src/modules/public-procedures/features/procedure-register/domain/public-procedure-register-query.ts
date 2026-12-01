import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import type { ListQueryParams } from "@/building-blocks/domain/pagination";

/**
 * The procedure statuses the public register may show. A procedure reaches one
 * of these only once its concession notice has been published; DRAFT and
 * PENDING_PUBLICATION precede publication, so their data must never appear
 * here. Declared locally rather than imported from the procedures module: this
 * module reads the published registry, so the set it exposes is part of its own
 * contract with the public rather than a detail borrowed from the workspace.
 */
export const PublicProcedureStatus = {
    Open: "OPEN",
    Suspended: "SUSPENDED",
    Completed: "COMPLETED",
    Terminated: "TERMINATED",
} as const;

export type PublicProcedureStatus =
    (typeof PublicProcedureStatus)[keyof typeof PublicProcedureStatus];

export const publicProcedureStatuses = Object.values(PublicProcedureStatus);

export function isPublicProcedureStatus(
    value: string,
): value is PublicProcedureStatus {
    return publicProcedureStatuses.includes(value as PublicProcedureStatus);
}

/**
 * The status of the registry file ("партида") a public procedure is entered
 * in. Declared locally for the same reason as `PublicProcedureStatus`: it is
 * part of this module's contract with the public.
 */
export const PublicProcedureBatchStatus = {
    Open: "OPEN",
    Closed: "CLOSED",
} as const;

export type PublicProcedureBatchStatus =
    (typeof PublicProcedureBatchStatus)[keyof typeof PublicProcedureBatchStatus];

export const publicProcedureBatchStatuses = Object.values(
    PublicProcedureBatchStatus,
);

export const PublicProcedureType = {
    Open: "OPEN",
    CompetitiveNegotiation: "COMPETITIVE_NEGOTIATION",
    CompetitiveDialogue: "COMPETITIVE_DIALOGUE",
    SocialSpecific: "SOCIAL_SPECIFIC",
} as const;

export type PublicProcedureType =
    (typeof PublicProcedureType)[keyof typeof PublicProcedureType];

export const publicProcedureTypes = Object.values(PublicProcedureType);

export function isPublicProcedureType(
    value: string,
): value is PublicProcedureType {
    return publicProcedureTypes.includes(value as PublicProcedureType);
}

export const PublicConcessionSubjectType = {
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

/**
 * The kind of concession as the register presents it: the concedent's own type,
 * or "joint" when two concedents conduct it together (чл. 17, ал. 6 ЗК).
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
export type PublicProcedureSortColumn =
    | "noticePublishedAt"
    | "publicationNumber"
    | "concessionName"
    | "status";

/**
 * The criteria the register filters by, on top of its base visibility rule.
 * Every field is optional: by default no criterion is selected and the whole
 * published register is listed.
 */
export type PublicProcedureFilterCriteria = {
    readonly publicationNumber?: string;
    readonly concessionName?: string;
    readonly concedentName?: string;
    readonly concessionKinds?: readonly ConcessionKind[];
    readonly procedureTypes?: readonly PublicProcedureType[];
    readonly subjectTypes?: readonly PublicConcessionSubjectType[];
    /** Tri-state: omitted means both sides of the threshold. */
    readonly isAboveEuropeanThreshold?: boolean;
    readonly statuses?: readonly PublicProcedureStatus[];
    /** Tri-state like the threshold: omitted means a file in either status. */
    readonly batchStatus?: PublicProcedureBatchStatus;
    readonly openedFrom?: Date;
    readonly openedTo?: Date;
    readonly terminatedFrom?: Date;
    readonly terminatedTo?: Date;
    readonly finishedFrom?: Date;
    readonly finishedTo?: Date;
    readonly suspendedFrom?: Date;
    readonly suspendedTo?: Date;
    readonly resumedFrom?: Date;
    readonly resumedTo?: Date;
    /** Tri-state: omitted means both, with and without. */
    readonly hasRelatedConcession?: boolean;
};

export type PublicProcedureRegisterQuery =
    ListQueryParams<PublicProcedureSortColumn> & PublicProcedureFilterCriteria;

/**
 * Upper bound on the rows a single export may produce. The export re-runs the
 * register's query without pagination, so an unfiltered register would
 * otherwise grow into an unbounded query and an unbounded response.
 */
export const publicProcedureExportRowLimit = 10_000;
