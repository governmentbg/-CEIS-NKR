import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import type { ConcessionStatus } from "@/modules/concessions/contract";
import type {
    PublicBatchTimelineProcedure,
    PublicConcessionSubjectType,
    PublicProcedureBatchStatus,
    PublicProcedureStatus,
    PublicProcedureType,
} from "../../../procedure-register";
import type {
    PublicComplaintDecisionType,
    PublicComplaintReviewBody,
    PublicProcedureDocumentType,
    PublicProcedurePublicationKind,
    PublicSignedDecisionKind,
    PublicTerminationDecisionType,
} from "../../domain/public-procedure-detail-query";

export type DetailConcessionLink = {
    readonly id: string;
    readonly publicationNumber: string;
    readonly status: ConcessionStatus;
};

/**
 * A decision the concedent has signed. `decisionNumber` and `decisionDate` stay
 * nullable even once signed, so the page renders a placeholder rather than
 * hiding the decision.
 */
export type PublicSignedDecision = {
    readonly id: string;
    readonly kind: PublicSignedDecisionKind;
    readonly decisionNumber: string | null;
    readonly decisionDate: Date | null;
    /** Names a termination decision; null on every other kind and on a termination whose type was never chosen. */
    readonly terminationDecisionType: PublicTerminationDecisionType | null;
};

export type PublicProcedurePublication = {
    readonly id: string;
    readonly kind: PublicProcedurePublicationKind;
    /** Read only to name a repeat procedure's opening notice. */
    readonly formKey: string;
    /** Never null: only published notices reach this read model. */
    readonly publishedAt: Date;
    /**
     * Whether the notice document has been generated and stored. Generation
     * happens after publication, so a freshly published notice can be listed
     * before its document exists.
     */
    readonly hasDocument: boolean;
    /**
     * Whether a below-threshold corrigendum has its consolidated version
     * stored: the one corrigendum carries both its correction notice and the
     * consolidated notice it produces. Always false on any other publication.
     */
    readonly hasConsolidatedDocument: boolean;
    /**
     * The Държавен вестник issue that announced the notice, recorded once the
     * concedent's officer confirms the gazette publication. Only a concession
     * notice ever carries one — a corrigendum is announced by the notice it
     * corrects, which a database CHECK enforces — and both values stay null
     * until that confirmation, so they are read as a pair.
     */
    readonly stateGazetteIssueNumber: string | null;
    readonly stateGazetteIssueDate: Date | null;
};

export type PublicProcedureDocumentVersion = {
    readonly entryId: string;
    readonly documentName: string;
    /** The version currently in force (`activeUntil` is unset). */
    readonly isCurrent: boolean;
    readonly publishedAt: Date;
};

export type PublicProcedureDocument = {
    readonly id: string;
    readonly type: PublicProcedureDocumentType;
    readonly description: string;
    /** Newest first, so the first entry is the current version. */
    readonly versions: readonly PublicProcedureDocumentVersion[];
};

export type PublicProcedureComplaintDecision = {
    readonly id: string;
    readonly type: PublicComplaintDecisionType;
    readonly decisionNumber: string;
    readonly decisionDate: Date;
    readonly reviewBody: PublicComplaintReviewBody;
    readonly documentName: string;
};

/**
 * A published complaint: its PDF and the reviewing bodies' decisions and
 * rulings. Publishing the complaint is what makes these public. None of the
 * complaint's registration data is shown, and never the complainant's data.
 */
export type PublicProcedureComplaint = {
    readonly id: string;
    readonly documentName: string;
    /** Oldest first. */
    readonly decisions: readonly PublicProcedureComplaintDecision[];
};

/**
 * The registry file's closing document, public from the moment the file is
 * closed. Keyed by the file rather than the document, so the download URL never
 * carries a raw document id; the file's name is not part of the public view.
 */
export type PublicProcedureBatchClosingDocument = {
    readonly batchId: string;
};

export type PublicProcedureDetail = {
    readonly id: string;
    /** The registry file's number, entered when the notice publishes, so never null for a public procedure. */
    readonly publicationNumber: string | null;
    /** The registry file's status; nullable for the same reason, never null for a public procedure. */
    readonly batchStatus: PublicProcedureBatchStatus | null;
    /** When the officer closed the registry file; null while it is open. */
    readonly batchClosedOn: Date | null;
    /** The closing document; null while the registry file is open, even once one is attached. */
    readonly batchClosingDocument: PublicProcedureBatchClosingDocument | null;
    /** The registry file's publicly visible procedures, oldest first. */
    readonly batchProcedures: readonly PublicBatchTimelineProcedure[];
    readonly concessionName: string;
    readonly isAboveEuropeanThreshold: boolean;
    readonly status: PublicProcedureStatus;
    readonly procedureType: PublicProcedureType | null;
    readonly concessionSubjectType: PublicConcessionSubjectType | null;
    readonly subjectShortDescription: string | null;
    /** Already converted from Prisma's Decimal so it survives the client boundary. */
    readonly estimatedValueEur: number | null;
    /** The BGN original of `estimatedValueEur`, set only on a closed migrated procedure. */
    readonly estimatedValueBgn: number | null;
    readonly maxDurationMonths: number | null;
    readonly submissionDeadline: Date | null;
    readonly isJointConcession: boolean;
    /** The concedent's name as the procedure states it, not the live profile name. */
    readonly concedentName: string;
    readonly concedentType: ConcedentType | null;
    /** The joint partners' names as the procedure states them, in the agreement's order. */
    readonly jointConcedentNames: readonly string[];
    /**
     * When the concession notice went public. Null on a procedure migrated
     * without a national notice.
     */
    readonly noticePublishedAt: Date | null;
    readonly concession: DetailConcessionLink | null;
    readonly signedDecisions: readonly PublicSignedDecision[];
    readonly publications: readonly PublicProcedurePublication[];
};
