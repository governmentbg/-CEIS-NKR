import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import type {
    PublicConcessionLaw,
    PublicConcessionStatus,
    PublicConcessionSubjectType,
} from "../../domain/public-concession-register-query";

/**
 * The procedure a concession was awarded through, as the register cites it.
 * Null for a concession created directly under a special law.
 */
export type RegisterProcedureLink = {
    readonly id: string;
    readonly publicationNumber: string;
};

/**
 * One site the concession is performed at, as nomenclature ids resolved to
 * names where they are rendered. The first row is the primary site.
 */
export type PublicConcessionPlace = {
    readonly settlement: string;
    readonly municipality: string;
};

/**
 * One card in the public concessions register, assembled in a single query: the
 * concession, the concedent that granted it, and the procedure it came from.
 */
export type PublicConcessionRegisterItem = {
    readonly id: string;
    /** Minted on first publish, so never null for a public row. */
    readonly publicationNumber: string;
    readonly concessionName: string;
    readonly status: PublicConcessionStatus;
    readonly law: PublicConcessionLaw;
    /** Null for a concession created directly under a special law. */
    readonly isAboveEuropeanThreshold: boolean | null;
    readonly concessionSubjectType: PublicConcessionSubjectType;
    readonly objectShortDescription: string | null;
    readonly placesOfPerformance: readonly PublicConcessionPlace[];
    /** Named in the published award notice, so public once the row is. */
    readonly concessionaireName: string | null;
    readonly isJointConcession: boolean;
    /** The concedent's name as the concession states it, not the live profile name. */
    readonly concedentName: string;
    /** Null when the granting organization has no concedent record. */
    readonly concedentType: ConcedentType | null;
    /**
     * The other concedents of a joint concession, which granted it alongside
     * the first (чл. 17, ал. 6 ЗК), in the agreement's order, named as the
     * concession states them. Empty unless the concession is joint. Carried
     * because a concedent-name search matches any party, so a row found by one
     * of these names must show it.
     */
    readonly jointConcedentNames: readonly string[];
    readonly contractSignedOn: Date | null;
    readonly contractStartsOn: Date | null;
    /**
     * Set only when the status is TERMINATED, and absent even then on a
     * concession migrated as terminated: the previous registry kept no date.
     */
    readonly terminatedOn: Date | null;
    /**
     * When the award notice went public; drives the default ordering. Null on
     * a concession migrated without a published award notice.
     */
    readonly openedAt: Date | null;
    readonly procedure: RegisterProcedureLink | null;
};
