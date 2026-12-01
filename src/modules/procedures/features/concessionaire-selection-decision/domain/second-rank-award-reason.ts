export const SecondRankAwardReason = {
    MissingEvidence: "MISSING_EVIDENCE",
    RefusedContract: "REFUSED_CONTRACT",
} as const;

export type SecondRankAwardReason =
    (typeof SecondRankAwardReason)[keyof typeof SecondRankAwardReason];

export function isValidSecondRankAwardReason(
    value: string,
): value is SecondRankAwardReason {
    return Object.values(SecondRankAwardReason).includes(
        value as SecondRankAwardReason,
    );
}
