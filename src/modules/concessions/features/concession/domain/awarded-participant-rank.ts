// «За концесионер е определен»: which participant the award designated. Other
// stands for the legacy answers that fit neither rank and is open to a
// migrated concession alone (docs/adr/migration/migration-0002-legacy-data-migration.md).
export const AwardedParticipantRank = {
    FirstRanked: "FIRST_RANKED",
    SecondRanked: "SECOND_RANKED",
    Other: "OTHER",
} as const;

export type AwardedParticipantRank =
    (typeof AwardedParticipantRank)[keyof typeof AwardedParticipantRank];

export function isValidAwardedParticipantRank(
    value: string,
): value is AwardedParticipantRank {
    return Object.values(AwardedParticipantRank).includes(
        value as AwardedParticipantRank,
    );
}
