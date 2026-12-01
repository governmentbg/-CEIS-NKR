import {
    normalizeText,
    normalizeTextArray,
} from "./canonical-subscription-filter";

export interface NewProceduresFilterInput {
    readonly concessionName?: string;
    readonly concedentName?: string;
    readonly concessionKinds?: readonly string[];
    readonly procedureTypes?: readonly string[];
    readonly subjectTypes?: readonly string[];
    readonly isAboveEuropeanThreshold?: boolean;
}

export interface CanonicalNewProceduresFilter {
    readonly concessionName: string | null;
    readonly concedentName: string | null;
    readonly concessionKinds: readonly string[];
    readonly procedureTypes: readonly string[];
    readonly subjectTypes: readonly string[];
    readonly isAboveEuropeanThreshold: boolean | null;
}

export interface ProcedureChangesFilter {
    readonly procedureId: string;
}

export function canonicalizeNewProceduresFilter(
    input: NewProceduresFilterInput,
): CanonicalNewProceduresFilter {
    return {
        concessionName: normalizeText(input.concessionName),
        concedentName: normalizeText(input.concedentName),
        concessionKinds: normalizeTextArray(input.concessionKinds),
        procedureTypes: normalizeTextArray(input.procedureTypes),
        subjectTypes: normalizeTextArray(input.subjectTypes),
        isAboveEuropeanThreshold: input.isAboveEuropeanThreshold ?? null,
    };
}

export function canonicalizeProcedureChangesFilter(
    procedureId: string,
): ProcedureChangesFilter {
    return { procedureId: procedureId.trim() };
}
