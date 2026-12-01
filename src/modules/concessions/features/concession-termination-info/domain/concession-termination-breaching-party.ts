export const ConcessionTerminationBreachingParty = {
    Concessionaire: "CONCESSIONAIRE",
    Grantor: "GRANTOR",
} as const;

export type ConcessionTerminationBreachingParty =
    (typeof ConcessionTerminationBreachingParty)[keyof typeof ConcessionTerminationBreachingParty];

export function isValidConcessionTerminationBreachingParty(
    value: string,
): value is ConcessionTerminationBreachingParty {
    return Object.values(ConcessionTerminationBreachingParty).includes(
        value as ConcessionTerminationBreachingParty,
    );
}
