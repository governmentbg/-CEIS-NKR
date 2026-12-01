export const AmendmentDecisionLegalBasis = {
    Art79_4_5: "ART_79_4_5",
    Art81_2: "ART_81_2",
    Art94_2_3: "ART_94_2_3",
} as const;

export type AmendmentDecisionLegalBasis =
    (typeof AmendmentDecisionLegalBasis)[keyof typeof AmendmentDecisionLegalBasis];

export function isValidAmendmentDecisionLegalBasis(
    value: string,
): value is AmendmentDecisionLegalBasis {
    return Object.values(AmendmentDecisionLegalBasis).includes(
        value as AmendmentDecisionLegalBasis,
    );
}
