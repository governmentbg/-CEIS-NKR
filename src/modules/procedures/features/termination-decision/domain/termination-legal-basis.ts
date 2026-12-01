import { TerminationDecisionType } from "./termination-decision-type";

export const TerminationLegalBasis = {
    Art117_1_1: "ART117_1_1",
    Art117_1_2_Art102_1_3: "ART117_1_2_ART102_1_3",
    Art117_1_3: "ART117_1_3",
    Art117_1_4: "ART117_1_4",
    Art117_1_5: "ART117_1_5",
    Art117_1_6: "ART117_1_6",
    Art117_1_7_Art115a_1_2_1: "ART117_1_7_ART115A_1_2_1",
    Art117_2_Sentence1_Art29_3: "ART117_2_SENTENCE1_ART29_3",
    Art117_2_Sentence2: "ART117_2_SENTENCE2",
} as const;

export type TerminationLegalBasis =
    (typeof TerminationLegalBasis)[keyof typeof TerminationLegalBasis];

export interface TerminationLegalBasisAvailabilityContext {
    readonly terminationDecisionType: TerminationDecisionType | null;
    readonly isProcedureAboveEuropeanThreshold: boolean;
    readonly isOpenProcedure: boolean;
}

// A repeat procedure re-runs the same concession, so the bases that assert the
// concession itself is no longer viable (no longer needed, unlawfully opened,
// no agreement with the runner-up, an exceptional-innovation offer, or a value
// that crossed the European threshold) contradict it and are withdrawn.
const basesUnavailableForRepeatProcedure: ReadonlySet<TerminationLegalBasis> =
    new Set([
        TerminationLegalBasis.Art117_1_3,
        TerminationLegalBasis.Art117_1_4,
        TerminationLegalBasis.Art117_1_6,
        TerminationLegalBasis.Art117_1_7_Art115a_1_2_1,
        TerminationLegalBasis.Art117_2_Sentence1_Art29_3,
    ]);

export function isValidTerminationLegalBasis(
    value: string,
): value is TerminationLegalBasis {
    return Object.values(TerminationLegalBasis).includes(
        value as TerminationLegalBasis,
    );
}

export function isTerminationLegalBasisAvailable(
    value: TerminationLegalBasis,
    context: TerminationLegalBasisAvailabilityContext,
): boolean {
    if (
        context.terminationDecisionType ===
            TerminationDecisionType.TerminateAndRepeatProcedure &&
        basesUnavailableForRepeatProcedure.has(value)
    ) {
        return false;
    }

    if (value === TerminationLegalBasis.Art117_1_7_Art115a_1_2_1) {
        return context.isOpenProcedure;
    }

    if (value === TerminationLegalBasis.Art117_2_Sentence1_Art29_3) {
        return !context.isProcedureAboveEuropeanThreshold;
    }

    if (value === TerminationLegalBasis.Art117_2_Sentence2) {
        return context.isProcedureAboveEuropeanThreshold;
    }

    return true;
}

export function getAvailableTerminationLegalBases(
    context: TerminationLegalBasisAvailabilityContext,
): readonly TerminationLegalBasis[] {
    return Object.values(TerminationLegalBasis).filter((basis) =>
        isTerminationLegalBasisAvailable(basis, context),
    );
}
