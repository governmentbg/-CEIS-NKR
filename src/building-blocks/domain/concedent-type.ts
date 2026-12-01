export const ConcedentType = {
    State: "state",
    Municipal: "municipal",
} as const;

export type ConcedentType = (typeof ConcedentType)[keyof typeof ConcedentType];

export function isValidConcedentType(value: string): value is ConcedentType {
    return Object.values(ConcedentType).includes(value as ConcedentType);
}
