export const ComplainantType = {
    NaturalPerson: "NATURAL_PERSON",
    LegalEntity: "LEGAL_ENTITY",
} as const;

export type ComplainantType =
    (typeof ComplainantType)[keyof typeof ComplainantType];

export function isValidComplainantType(
    value: string,
): value is ComplainantType {
    return Object.values(ComplainantType).includes(value as ComplainantType);
}
