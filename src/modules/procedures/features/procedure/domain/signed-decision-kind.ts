/**
 * The kinds of decision a concedent signs during a procedure. The value travels
 * in the public download URL, so it is validated against this set before any
 * decision is looked up.
 */
export const SignedDecisionKind = {
    Opening: "OPENING",
    Amendment: "AMENDMENT",
    ConcessionaireSelection: "CONCESSIONAIRE_SELECTION",
    SecondRankConcessionaireSelection: "SECOND_RANK_CONCESSIONAIRE_SELECTION",
    Termination: "TERMINATION",
} as const;

export type SignedDecisionKind =
    (typeof SignedDecisionKind)[keyof typeof SignedDecisionKind];

export const signedDecisionKinds = Object.values(SignedDecisionKind);

export function isSignedDecisionKind(
    value: string,
): value is SignedDecisionKind {
    return signedDecisionKinds.includes(value as SignedDecisionKind);
}
