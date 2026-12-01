import { ConcessionaireSelectionDecisionKind } from "./concessionaire-selection-decision-kind";

/**
 * The decision that determines the concessionaire: the second-place one once it
 * is signed, otherwise the first-ranked one. Everything that acts on "the award"
 * — completing the procedure, seeding the concession, the management page —
 * reads the procedure's decisions through this rule.
 *
 * A second-place decision only supersedes the first once it has been signed:
 * until then the concessionaire is still the one the signed first-ranked
 * decision determined, and a second-place decision left in preparation does not
 * unseat it.
 */
export function selectEffectiveConcessionaireSelectionDecision<
    TDecision extends {
        readonly kind: ConcessionaireSelectionDecisionKind;
        readonly isSigned: boolean;
    },
>(decisions: readonly TDecision[]): TDecision | null {
    const firstRanked = decisions.find(
        (decision) =>
            decision.kind === ConcessionaireSelectionDecisionKind.FirstRanked,
    );
    const secondRanked = decisions.find(
        (decision) =>
            decision.kind === ConcessionaireSelectionDecisionKind.SecondRanked,
    );

    if (secondRanked?.isSigned) {
        return secondRanked;
    }

    return firstRanked ?? secondRanked ?? null;
}
