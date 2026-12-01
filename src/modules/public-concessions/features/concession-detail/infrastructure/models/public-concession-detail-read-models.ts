import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import type {
    PublicConcessionLaw,
    PublicConcessionPlace,
    PublicConcessionStatus,
    PublicConcessionSubjectType,
} from "../../../concession-register";
import type {
    PublicConcessionDocumentType,
    PublicConcessionPublicationKind,
    PublicConcessionSubcontractingContractStatus,
} from "../../domain/public-concession-detail-query";

/**
 * The procedure a concession was awarded through, as the registry file cites
 * it. Null for a concession created directly under a special law.
 */
export type DetailProcedureLink = {
    readonly id: string;
    readonly publicationNumber: string;
};

export type PublicConcessionPublication = {
    readonly id: string;
    readonly kind: PublicConcessionPublicationKind;
    /** Never null: only published notices reach this read model. */
    readonly publishedAt: Date;
    /**
     * Whether the notice document has been generated and stored. Generation
     * happens after publication, so a freshly published notice can be listed
     * before its document exists.
     */
    readonly hasDocument: boolean;
    /**
     * The Държавен вестник issue that carried the notice. Stored on the
     * publication itself, unlike the procedure side where it lives only inside
     * the national form's answers, so the registry file can name it. Null on a
     * notice that never went to the gazette.
     */
    readonly stateGazetteIssueNumber: string | null;
    readonly stateGazetteIssueDate: Date | null;
};

/**
 * One published yearly execution information report. Several may exist for one
 * year — a correction is a new report — and both stay listed.
 */
export type PublicConcessionExecutionInfo = {
    readonly id: string;
    readonly reportingYear: number;
    /** Never null: only published reports reach this read model. */
    readonly publishedAt: Date;
    /**
     * Whether the report document has been generated and stored. Generation
     * happens after publication, so a freshly published report can be listed
     * before its document exists.
     */
    readonly hasDocument: boolean;
};

export type PublicConcessionDocumentVersion = {
    readonly entryId: string;
    readonly documentName: string;
    /** The version currently in force (`activeUntil` is unset). */
    readonly isCurrent: boolean;
    readonly publishedAt: Date;
};

export type PublicConcessionDocument = {
    readonly id: string;
    readonly type: PublicConcessionDocumentType;
    readonly description: string;
    /** Newest first, so the first entry is the current version. */
    readonly versions: readonly PublicConcessionDocumentVersion[];
};

export type PublicConcessionDetail = {
    readonly id: string;
    /** Minted on first publish, so never null for a public concession. */
    readonly publicationNumber: string;
    readonly concessionName: string;
    readonly status: PublicConcessionStatus;
    readonly law: PublicConcessionLaw;
    /** A ЗК concession awarded directly under Приложение № 4 към чл. 26 ЗК, without a procedure. */
    readonly isAnnex4Exception: boolean;
    /** Null for a concession created directly under a special law. */
    readonly isAboveEuropeanThreshold: boolean | null;
    readonly concessionSubjectType: PublicConcessionSubjectType;
    readonly subjectShortDescription: string | null;
    readonly objectShortDescription: string | null;
    readonly concessionTerritory: string | null;
    readonly placesOfPerformance: readonly PublicConcessionPlace[];
    /** Named in the published award notice, so public once the concession is. */
    readonly concessionaireName: string | null;
    readonly isJointConcession: boolean;
    /** The concedent's name as the concession states it, not the live profile name. */
    readonly concedentName: string;
    /** Null when the granting organization has no concedent record. */
    readonly concedentType: ConcedentType | null;
    /**
     * The other concedents of a joint concession, which granted it alongside
     * the first (чл. 17, ал. 6 ЗК), in the agreement's order, named as the
     * concession states them. Empty unless the concession is joint.
     */
    readonly jointConcedentNames: readonly string[];
    /** Already converted from Prisma's Decimal so it survives the client boundary. */
    readonly contractValueEur: number | null;
    /** The BGN original of `contractValueEur`, set only on a closed migrated concession. */
    readonly contractValueBgn: number | null;
    readonly contractSignedOn: Date | null;
    readonly contractStartsOn: Date | null;
    readonly contractDurationMonths: number | null;
    /**
     * Set only when the status is TERMINATED, and absent even then on a
     * concession migrated as terminated: the previous registry kept no date.
     */
    readonly terminatedOn: Date | null;
    /**
     * When the award notice went public. Null on a concession migrated
     * without a published award notice.
     */
    readonly openedAt: Date | null;
    readonly procedure: DetailProcedureLink | null;
    readonly publications: readonly PublicConcessionPublication[];
};

export type PublicConcessionSubcontractingContract = {
    readonly id: string;
    readonly status: PublicConcessionSubcontractingContractStatus;
    readonly contractNumber: string;
    readonly signedDate: Date;
    readonly providedToConcedentDate: Date;
    readonly effectiveDate: Date;
    readonly termInMonths: number;
    readonly subcontractorName: string;
    readonly subcontractorCountryCode: string | null;
    readonly subcontractorRegister: string | null;
    readonly subcontractorNamedInApplication: boolean | null;
    readonly activities: readonly string[];
};

export type PublicConcessionTerminationInfo = {
    readonly id: string;
    /** Never null: only a published record reaches this read model. */
    readonly publishedAt: Date;
};
