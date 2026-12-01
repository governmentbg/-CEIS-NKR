export const ProcedureType = {
    Open: "OPEN",
    CompetitiveNegotiation: "COMPETITIVE_NEGOTIATION",
    CompetitiveDialogue: "COMPETITIVE_DIALOGUE",
    SocialSpecific: "SOCIAL_SPECIFIC",
} as const;

export type ProcedureType = (typeof ProcedureType)[keyof typeof ProcedureType];

export function isValidProcedureType(value: string): value is ProcedureType {
    return Object.values(ProcedureType).includes(value as ProcedureType);
}
