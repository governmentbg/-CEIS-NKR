import type { JointConcedent } from "@/building-blocks/domain/joint-concedent";
import type { ListQueryParams } from "@/building-blocks/domain/pagination";
import type { ConcessionSubjectType } from "../../domain/concession-subject-type";
import type {
    AwardCriterion,
    ProcedureBusinessActivity,
} from "../../domain/procedure";
import type { ProcedureBatchStatus } from "../../domain/procedure-batch-status";
import type { ProcedureStatus } from "../../domain/procedure-status";
import type { ProcedureType } from "../../domain/procedure-type";

export type ProcedureListItem = {
    readonly id: string;
    readonly concessionName: string;
    readonly isAboveEuropeanThreshold: boolean;
    readonly isMigrated: boolean;
    /** The registry file's number, entered when the notice publishes; null until then. */
    readonly publicationNumber: string | null;
    /** The registry file's status; null while the procedure has no file yet. */
    readonly batchStatus: ProcedureBatchStatus | null;
    /** The registry file's procedures, oldest first; empty while the procedure has no file yet. */
    readonly batchProcedures: readonly ProcedureBatchTimelineRow[];
    readonly status: ProcedureStatus;
    readonly createdAt: Date;
    /** The id of this procedure's amendment, if one exists; drives the per-row amendment menu. */
    readonly amendmentId: string | null;
    /** That amendment's status; the menu offers Discard only while it is a draft. */
    readonly amendmentStatus: ProcedureStatus | null;
    /**
     * Whether that amendment is parked waiting for an officer to report the
     * Държавен вестник issue of its corrigendum. It is pending publication, but
     * nothing will merge until the officer acts on the amendment itself, so it
     * stays reachable and keeps its draft badge
     * (docs/adr/0022-procedure-amendment-gazette-publication.md).
     */
    readonly isAmendmentAwaitingGazetteConfirmation: boolean;
    /** Whether this procedure's status still allows a new amendment to be started. */
    readonly canCreateAmendment: boolean;
    readonly isAwaitingEnrichment: boolean;
    /** Whether the per-row delete action should show; mirrors `Procedure.ensureDeletable` (the list already excludes amendment rows). */
    readonly canDelete: boolean;
};

export type ProcedureBasicData = {
    readonly id: string;
    readonly concedentOrganizationId: string;
    readonly status: ProcedureStatus;
    readonly concessionName: string;
    readonly concedentName: string;
    readonly isMigrated: boolean;
    readonly isAwaitingEnrichment: boolean;
    /** An amendment is a working copy of a procedure whose opening notice is published. */
    readonly isAmendment: boolean;
    /**
     * Whether the subject type and the sub-types are read-only: above the European
     * threshold they decide the opening notice's form, which is fixed from the
     * moment the notice draft exists (docs/adr/0032-zk-light-regime-social-services-notices.md).
     */
    readonly isSubjectLocked: boolean;
    /** The registry file the procedure is entered in; null until the notice publishes and on amendments. */
    readonly batchId: string | null;
    /** That file's number, flattened for every display of it. */
    readonly publicationNumber: string | null;
    readonly isAboveEuropeanThreshold: boolean;
    readonly concessionSubjectType: ConcessionSubjectType | null;
    readonly constructionSubTypes: readonly string[];
    readonly servicesSubTypes: readonly string[];
    readonly isSectorActivity: boolean | null;
    readonly isReservedConcession: boolean | null;
    readonly subjectShortDescription: string | null;
    readonly cpvMain: string | null;
    readonly cpvAdditional: readonly string[];
    readonly businessActivities: readonly ProcedureBusinessActivity[];
    readonly objectSettlement: string | null;
    readonly objectMunicipality: string | null;
    readonly objectNutsCode: string | null;
    readonly objectShortDescription: string | null;
    readonly concessionTerritory: string | null;
    readonly hasAccessories: boolean | null;
    readonly accessoriesDescription: string | null;
    readonly geoLat: number | null;
    readonly geoLng: number | null;
    readonly estimatedValueEur: number | null;
    /** The BGN original of `estimatedValueEur`, set only on a closed migrated procedure. */
    readonly estimatedValueBgn: number | null;
    readonly maxDurationMonths: number | null;
    readonly durationCanChangeByOffer: boolean | null;
    readonly procedureType: ProcedureType | null;
    readonly submissionDeadline: Date | null;
    readonly awardCriteria: readonly AwardCriterion[] | null;
    readonly euFunded: boolean | null;
    readonly euProjectInfo: string | null;
    /**
     * The other concedents under the joint concession agreement (чл. 17, ал. 6
     * ЗК), in the agreement's order, each with the name this procedure states
     * for it; empty when the procedure is not joint.
     */
    readonly jointConcedents: readonly JointConcedent[];
};

export type ProcedureBasicDataRow = Omit<ProcedureBasicData, "isSubjectLocked">;

/**
 * The amendment-relationship facts for one procedure: whether it is itself an
 * amendment (and of which original, plus that original's name for the banner),
 * or whether — as an original — it already has an amendment.
 */
export type ProcedureAmendmentContext = {
    readonly id: string;
    readonly status: ProcedureStatus;
    readonly concedentOrganizationId: string;
    readonly amendmentOfProcedureId: string | null;
    readonly amendmentId: string | null;
    readonly amendmentStatus: ProcedureStatus | null;
};

/**
 * One non-deleted procedure of a registry file, as the batch timeline lists it.
 * `noticePublishedAt` is when its concession notice was published; null until then.
 */
export type ProcedureBatchTimelineRow = {
    readonly id: string;
    readonly repeatOfProcedureId: string | null;
    readonly status: ProcedureStatus;
    readonly createdAt: Date;
    readonly noticePublishedAt: Date | null;
};

/** One procedure of a registry file, as the batch page lists it. */
export type ProcedureBatchProcedureRow = ProcedureBatchTimelineRow & {
    readonly concessionName: string;
};

/**
 * A registry file ("партида") with every procedure entered in it, oldest first.
 * `closingDocumentId` and `closedOn` are null while the file is open and no
 * document has been attached yet.
 */
export type ProcedureBatchViewRow = {
    readonly id: string;
    readonly publicationNumber: string;
    readonly concedentOrganizationId: string;
    readonly status: ProcedureBatchStatus;
    readonly closingDocumentId: string | null;
    readonly closedOn: Date | null;
    readonly procedures: readonly ProcedureBatchProcedureRow[];
};

/**
 * An open registry file whose procedures have all ended and whose concedent is
 * due a reminder to close it. `latestProcedureId` is the newest procedure in
 * the file, whose workspace hosts the batch page the reminder links to.
 */
export type ProcedureBatchClosingReminderRow = {
    readonly id: string;
    readonly publicationNumber: string;
    readonly concedentOrganizationId: string;
    readonly latestProcedureId: string;
    readonly concessionName: string;
};

/** The registry file's status and document, which decide whether the closing document is public. */
export type ProcedureBatchPublicDownloadTarget = {
    readonly status: ProcedureBatchStatus;
    readonly closingDocumentId: string | null;
};

/**
 * One amendment decision as the procedure nav lists it. `decisionDate` is null
 * until the decision's data form is completed, so the nav needs a fallback label.
 */
export type ProcedureNavAmendmentDecision = {
    readonly id: string;
    readonly decisionNumber: string | null;
    readonly decisionDate: Date | null;
};

/**
 * The amendment decisions the procedure nav offers: those already merged into
 * the original, plus the one an amendment is still preparing.
 */
export type ProcedureDecisionsNav = {
    readonly concedentOrganizationId: string;
    readonly hasOpeningDecision: boolean;
    readonly isRepeat: boolean;
    readonly isMigrated: boolean;
    readonly appliedAmendmentDecisions: readonly ProcedureNavAmendmentDecision[];
    readonly currentAmendmentDecision: ProcedureNavAmendmentDecision | null;
};

/**
 * One pin on the public map. Only published procedures (status Open,
 * Suspended, Completed, or Terminated) can produce this DTO,
 * and publication requires every field here, so none of them are nullable.
 */
export type ProcedureMapPin = {
    readonly id: string;
    readonly publicationNumber: string;
    readonly concessionName: string;
    readonly geoLat: number;
    readonly geoLng: number;
    readonly objectSettlement: string;
    readonly objectMunicipality: string;
    readonly status: ProcedureStatus;
    readonly isAboveEuropeanThreshold: boolean;
    /** The publicly visible procedures of its registry file, oldest first. */
    readonly batchProcedures: readonly {
        readonly id: string;
        readonly repeatOfProcedureId: string | null;
    }[];
};

/** A saved-subscription concession kind value; "joint" has no concedent type of its own, so it is matched separately from "state"/"municipal". */
export type ConcessionKindFilter = "state" | "municipal" | "joint";

/**
 * Filter criteria for the subscriptions digest's bulk "new procedures matching
 * a saved filter" sweep. Reproduces the public register's publicly-visible and
 * concession-kind rules from inside `procedures` itself, since a background
 * worker cannot import the `public-procedures` read-model module (see
 * "Read-Model Modules" in docs/modular-monolith.md).
 */
export type PubliclyVisibleProcedureCriteria = {
    readonly concessionName?: string;
    readonly procedureTypes?: readonly ProcedureType[];
    readonly subjectTypes?: readonly ConcessionSubjectType[];
    readonly isAboveEuropeanThreshold?: boolean;
    readonly concessionKinds?: readonly ConcessionKindFilter[];
    /** Organization ids matching a concedentName search against either concedent slot; pre-resolved by core, which owns concedent names. */
    readonly concedentNameMatchOrganizationIds?: readonly string[];
    /** Organization ids matching the non-joint values of concessionKinds by concedent type; pre-resolved by core, which owns concedent types. */
    readonly concessionKindMatchOrganizationIds?: readonly string[];
    readonly noticePublishedFrom: Date;
    readonly noticePublishedBefore: Date;
};

export type PubliclyVisibleProcedureDto = {
    readonly id: string;
    readonly concessionName: string;
    readonly publicationNumber: string | null;
};

/** Columns the procedures list can be sorted by (validated against URL input). */
export type ProcedureSortColumn =
    | "concessionName"
    | "isAboveEuropeanThreshold"
    | "status"
    | "createdAt";

/** Repository-facing list query: pagination/sort/search scoped to one concedent, plus a status filter. */
export type ProcedureListQuery = ListQueryParams<ProcedureSortColumn> & {
    readonly concedentOrganizationId: string;
    readonly statuses?: readonly ProcedureStatus[];
    readonly isAwaitingEnrichment?: boolean;
};
