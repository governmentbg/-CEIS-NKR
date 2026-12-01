import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import type { ConcessionStatus } from "@/modules/concessions/contract";
import type {
    PublicConcessionSubjectType,
    PublicProcedureBatchStatus,
    PublicProcedureStatus,
    PublicProcedureType,
} from "../../domain/public-procedure-register-query";

/**
 * The concession a procedure produced, as the register cites it. Present only
 * once the concession has been published — a concession still being prepared
 * has no publication number and must not surface here.
 */
export type RegisterConcessionLink = {
    readonly id: string;
    readonly publicationNumber: string;
    readonly status: ConcessionStatus;
};

/**
 * A publicly visible procedure of a registry file, as the batch timeline lists
 * it. Its creation date is not public, so only the notice date is carried.
 */
export type PublicBatchTimelineProcedure = {
    readonly id: string;
    readonly repeatOfProcedureId: string | null;
    readonly status: PublicProcedureStatus;
    /** Null on a procedure migrated without a national notice. */
    readonly noticePublishedAt: Date | null;
};

/**
 * One card in the public procedures register, assembled in a single query: the
 * procedure, the concedent that opened it, and the concession it produced.
 */
export type PublicProcedureRegisterItem = {
    readonly id: string;
    /** The registry file's number, entered when the notice publishes, so never null for a public row. */
    readonly publicationNumber: string | null;
    /** The registry file's status; nullable for the same reason, never null for a public row. */
    readonly batchStatus: PublicProcedureBatchStatus | null;
    /** The registry file's publicly visible procedures, oldest first. */
    readonly batchProcedures: readonly PublicBatchTimelineProcedure[];
    readonly concessionName: string;
    readonly isAboveEuropeanThreshold: boolean;
    readonly status: PublicProcedureStatus;
    readonly procedureType: PublicProcedureType | null;
    readonly concessionSubjectType: PublicConcessionSubjectType | null;
    readonly isJointConcession: boolean;
    /** The concedent's name as the procedure states it, not the live profile name. */
    readonly concedentName: string;
    /** Null when the opening organization has no concedent record. */
    readonly concedentType: ConcedentType | null;
    /**
     * The other concedents of a joint concession, which conduct the procedure
     * alongside the first (чл. 17, ал. 6 ЗК), in the agreement's order, named
     * as the procedure states them. Empty unless the concession is joint.
     * Carried because a concedent-name search matches any party, so a row
     * found by one of these names must show it.
     */
    readonly jointConcedentNames: readonly string[];
    /**
     * When the concession notice went public; drives the default ordering.
     * Null on a procedure migrated without a national notice.
     */
    readonly noticePublishedAt: Date | null;
    /** Null unless the procedure has a signed termination decision. */
    readonly terminatedAt: Date | null;
    readonly concession: RegisterConcessionLink | null;
};
