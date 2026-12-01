import type { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import type { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import type { JointConcedent } from "@/building-blocks/domain/joint-concedent";
import type { ListQueryParams } from "@/building-blocks/domain/pagination";
import type { AwardedParticipantRank } from "../../domain/awarded-participant-rank";
import type { ConcessionContractTermLimit } from "../../domain/concession";
import type { ConcessionStatus } from "../../domain/concession-status";
import type { ConcessionSubjectType } from "../../domain/concession-subject-type";

export type ConcessionListItem = {
    readonly id: string;
    readonly concessionName: string;
    readonly law: ConcessionLaw;
    readonly origin: ConcessionOrigin;
    /** Null under the special laws, where the threshold does not apply; non-null exactly for ЗК. */
    readonly isAboveEuropeanThreshold: boolean | null;
    readonly isMigrated: boolean;
    /** Null only on a draft whose subject is chosen and not chosen yet. */
    readonly concessionSubjectType: ConcessionSubjectType | null;
    /** The concession's own Lot ID, minted on first publish; null until then. */
    readonly publicationNumber: string | null;
    readonly status: ConcessionStatus;
    readonly createdAt: Date;
    /** Non-null exactly when a completed procedure produced this concession; drives the per-row delete gate (`Concession.ensureDeletable`). */
    readonly procedureId: string | null;
    /** The id of this concession's amendment, if one exists; drives the per-row amendment menu. */
    readonly amendmentId: string | null;
    /** That amendment's status; the menu offers Discard only while it is a draft. */
    readonly amendmentStatus: ConcessionStatus | null;
    /**
     * Whether that amendment is parked waiting for an officer to report the
     * Държавен вестник issue of its national notice. It is pending publication,
     * but nothing will merge until the officer acts on the amendment itself, so
     * it stays reachable and keeps its draft badge.
     */
    readonly isAmendmentAwaitingGazetteConfirmation: boolean;
    /** Whether a new amendment may be started: the concession is in force and carries none. */
    readonly canCreateAmendment: boolean;
    readonly isAwaitingEnrichment: boolean;
    /** Awaiting enrichment through its working copy, which cannot be discarded. */
    readonly isEnrichedThroughWorkingCopy: boolean;
    /** Whether the per-row delete action should show; mirrors `Concession.ensureDeletable` (the list already excludes amendment rows). */
    readonly canDelete: boolean;
};

/**
 * What a caller holding a procedure needs to link to the concession that
 * procedure produced: enough to name it and route to it, nothing more.
 */
export type ConcessionProcedureOriginView = {
    readonly id: string;
    readonly concedentOrganizationId: string;
    readonly concessionName: string;
    /** The concession's own Lot ID, minted on first publish; null until then. */
    readonly publicationNumber: string | null;
};

/**
 * What the detail shell needs to name and classify one concession: the header
 * bar's title, Lot ID and badges, the step navigation, and the notice a
 * procedure-born concession shows. The procedure reference is read from the
 * snapshotted columns — the concession never joins back to the procedure.
 */
export type ConcessionDetailView = {
    readonly id: string;
    readonly concedentOrganizationId: string;
    readonly concessionName: string;
    readonly law: ConcessionLaw;
    /** Where the concession came from; copied onto an amendment, whose own procedureId is null. */
    readonly origin: ConcessionOrigin;
    readonly status: ConcessionStatus;
    /** The concession's own Lot ID, minted on first publish; null until then. */
    readonly publicationNumber: string | null;
    /** Null under the special laws, where the threshold does not apply; non-null exactly for ЗК. */
    readonly isAboveEuropeanThreshold: boolean | null;
    readonly isMigrated: boolean;
    readonly isAwaitingEnrichment: boolean;
    /** A migrated ЗПБ or ЗВ concession awaiting enrichment, enriched through its working copy rather than on this page. */
    readonly isEnrichedThroughWorkingCopy: boolean;
    /** Whether the concession rests on ЗК, procedure-born or under Приложение № 4. True on a ЗК amendment too. */
    readonly isZkConcession: boolean;
    readonly procedureId: string | null;
    /** The originating procedure's Lot ID, snapshotted at creation; null when the concession is manual. */
    readonly procedurePublicationNumber: string | null;
};

export type ConcessionaireGroupMemberView = {
    readonly name: string;
    readonly registrationData: string;
};

/** One site the concession is performed at; the first row is the primary site. */
export type ConcessionPlaceOfPerformanceView = {
    readonly settlement: string;
    readonly municipality: string;
    readonly nutsCode: string;
};

/** One service in the concession subject. `key` survives the amendment copy so the amendment notice can pair a changed row with the row it changed. */
export type ConcessionServiceView = {
    readonly key: string;
    readonly name: string;
    readonly cpvCode: string;
    readonly priceEur: number;
};

/** A service row of the basic data page, with the BGN original of its price where a closed migrated concession carries one. */
export type ConcessionBasicDataServiceView = ConcessionServiceView & {
    readonly priceBgn: number | null;
};

/** One economic activity the concessionaire may carry out with the object; keyed for the same reason a service is. */
export type ConcessionEconomicActivityView = {
    readonly key: string;
    readonly description: string;
};

/**
 * The whole editable and read-only field set the basic data page renders.
 * `contractEndsOn` is derived from the term and never stored; it is carried here
 * for the initial render and recomputed client-side while the author edits.
 */
export type ConcessionBasicData = {
    readonly id: string;
    readonly concedentOrganizationId: string;
    readonly law: ConcessionLaw;
    readonly origin: ConcessionOrigin;
    /** An amendment keeps the subject it was copied with; only the sub-types stay editable. */
    readonly isAmendment: boolean;
    /** Imported from the previous registry; relaxes the publish rules and unlocks the legacy answers. */
    readonly isMigrated: boolean;
    /** Open and migrated with its basic data not yet enriched: editable once, with an explicit save. */
    readonly isAwaitingEnrichment: boolean;
    /** A migrated ЗПБ or ЗВ concession awaiting enrichment, enriched through its working copy rather than on this page. */
    readonly isEnrichedThroughWorkingCopy: boolean;
    /** The author states the subject in the basic data: Приложение № 4, or a procedure whose subject was legacy. */
    readonly isSubjectChosen: boolean;
    /**
     * Whether the chosen subject and its sub-types are read-only: above the European
     * threshold they decide the award notice's form, which is fixed from the moment
     * the notice exists (docs/adr/0032-zk-light-regime-social-services-notices.md).
     */
    readonly isSubjectLocked: boolean;
    /** «За концесионер е определен» must be answered before the concession publishes. */
    readonly isAwardedParticipantRankRequired: boolean;
    /** Null under the special laws, where the threshold does not apply; non-null exactly for ЗК. */
    readonly isAboveEuropeanThreshold: boolean | null;
    readonly status: ConcessionStatus;
    /** Non-null exactly when a completed procedure produced this concession; drives the delete gate (`Concession.ensureDeletable`). */
    readonly procedureId: string | null;
    readonly concessionName: string;
    readonly concedentName: string;
    /** The other concedents of a joint concession, in the agreement's order, each with the name this concession states for it. */
    readonly jointConcedents: readonly JointConcedent[];
    /** Null only on a draft whose subject is chosen and not chosen yet. */
    readonly concessionSubjectType: ConcessionSubjectType | null;
    readonly constructionSubTypes: readonly string[];
    readonly servicesSubTypes: readonly string[];
    readonly subjectShortDescription: string | null;
    readonly objectShortDescription: string | null;
    readonly concessionTerritory: string | null;
    readonly placesOfPerformance: readonly ConcessionPlaceOfPerformanceView[];
    readonly geoLat: number | null;
    readonly geoLng: number | null;
    readonly awardDecisionNumber: string | null;
    readonly awardDecisionDate: Date | null;
    readonly awardedParticipantRank: AwardedParticipantRank | null;
    readonly awardedParticipantRankOtherExplanation: string | null;
    readonly mainCpvCode: string | null;
    readonly additionalCpvCodes: readonly string[];
    readonly estimatedValueEur: number | null;
    /** The BGN originals of the euro amounts below are set only on a closed migrated concession. */
    readonly estimatedValueBgn: number | null;
    readonly worksVolume: string | null;
    readonly services: readonly ConcessionBasicDataServiceView[];
    readonly economicActivities: readonly ConcessionEconomicActivityView[];
    readonly investmentProgramAmountEur: number | null;
    readonly investmentProgramAmountBgn: number | null;
    readonly minimumConcessionRemunerationEur: number | null;
    readonly minimumConcessionRemunerationBgn: number | null;
    readonly concessionPaymentsEur: number | null;
    readonly concessionPaymentsBgn: number | null;
    readonly euFundedProject: boolean | null;
    readonly euProjectInformation: string | null;
    readonly concessionaireName: string | null;
    readonly concessionaireRegistrationData: string | null;
    readonly concessionaireNationality: string | null;
    readonly concessionaireIsGroup: boolean | null;
    readonly concessionaireGroupMembers:
        | readonly ConcessionaireGroupMemberView[]
        | null;
    readonly concessionaireGroupRepresentative: string | null;
    readonly contractValueEur: number | null;
    readonly contractValueBgn: number | null;
    readonly contractSignedOn: Date | null;
    readonly contractStartsOn: Date | null;
    readonly contractDurationMonths: number | null;
    readonly contractEndsOn: Date | null;
    // Set only on an amendment the extension limit applies to: the initial
    // term and the longest term the amendment may state.
    readonly contractTermLimit: ConcessionContractTermLimit | null;
};

/**
 * The pre-amendment values an amendment notice reports as «било», read off the
 * original an amendment points at. Exactly the fields a §7 section compares, so
 * the diff has one source and the notice cannot report a change to something
 * nobody can see.
 */
export type ConcessionAmendmentSourceView = {
    readonly contractValueEur: number | null;
    readonly contractDurationMonths: number | null;
    readonly mainCpvCode: string | null;
    readonly additionalCpvCodes: readonly string[];
    readonly worksVolume: string | null;
    readonly investmentProgramAmountEur: number | null;
    readonly minimumConcessionRemunerationEur: number | null;
    readonly concessionPaymentsEur: number | null;
    readonly concessionaireName: string | null;
    readonly concessionaireRegistrationData: string | null;
    readonly concessionaireNationality: string | null;
    readonly services: readonly ConcessionServiceView[];
    readonly economicActivities: readonly ConcessionEconomicActivityView[];
};

export type ConcessionMapPin = {
    readonly id: string;
    readonly publicationNumber: string;
    readonly concessionName: string;
    readonly geoLat: number;
    readonly geoLng: number;
    /**
     * The primary site — the first place of performance. A ЗК concession with
     * none is not pinned; a special-law concession is pinned by its
     * coordinates alone and has none, its law hiding its places.
     */
    readonly primarySite: {
        readonly settlement: string;
        readonly municipality: string;
    } | null;
    readonly status: ConcessionStatus;
    /** Null under the special laws, where the threshold does not apply; non-null exactly for ЗК. */
    readonly isAboveEuropeanThreshold: boolean | null;
};

/**
 * The amendment relationship for one concession, read in a single query: an
 * amendment's own original (and its name), or an original's existing amendment.
 */
export type ConcessionAmendmentContext = {
    readonly id: string;
    readonly status: ConcessionStatus;
    readonly concedentOrganizationId: string;
    readonly amendmentOfConcessionId: string | null;
    readonly amendmentId: string | null;
    readonly amendmentStatus: ConcessionStatus | null;
};

/** A saved-subscription concession kind value; "joint" has no concedent type of its own, so it is matched separately from "state"/"municipal". */
export type ConcessionKindFilter = "state" | "municipal" | "joint";

/**
 * Filter criteria for the subscriptions digest's bulk "new concessions matching
 * a saved filter" sweep. Reproduces the public register's publicly-visible,
 * concession-kind, and place-of-performance rules from inside `concessions`
 * itself, since a background worker cannot import the `public-concessions`
 * read-model module (see "Read-Model Modules" in docs/modular-monolith.md).
 */
export type PubliclyVisibleConcessionCriteria = {
    readonly concessionName?: string;
    readonly concessionaireName?: string;
    readonly subjectTypes?: readonly ConcessionSubjectType[];
    readonly isAboveEuropeanThreshold?: boolean;
    readonly hasRelatedProcedure?: boolean;
    readonly districtIds?: readonly string[];
    readonly municipalityIds?: readonly string[];
    readonly settlementIds?: readonly string[];
    readonly concessionKinds?: readonly ConcessionKindFilter[];
    /** Organization ids matching a concedentName search against either concedent slot; pre-resolved by core, which owns concedent names. */
    readonly concedentNameMatchOrganizationIds?: readonly string[];
    /** Organization ids matching the non-joint values of concessionKinds by concedent type; pre-resolved by core, which owns concedent types. */
    readonly concessionKindMatchOrganizationIds?: readonly string[];
    readonly noticePublishedFrom: Date;
    readonly noticePublishedBefore: Date;
};

export type PubliclyVisibleConcessionDto = {
    readonly id: string;
    readonly concessionName: string;
    readonly publicationNumber: string | null;
};

/** Columns the concessions list can be sorted by (validated against URL input). */
export type ConcessionSortColumn =
    | "concessionName"
    | "law"
    | "status"
    | "createdAt";

/** Repository-facing list query: pagination/sort/search scoped to one concedent, plus the status and law filters. */
export type ConcessionListQuery = ListQueryParams<ConcessionSortColumn> & {
    readonly concedentOrganizationId: string;
    readonly statuses?: readonly ConcessionStatus[];
    readonly laws?: readonly ConcessionLaw[];
    readonly isAwaitingEnrichment?: boolean;
};
