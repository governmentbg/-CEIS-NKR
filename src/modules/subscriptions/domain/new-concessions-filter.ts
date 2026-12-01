import {
    normalizeText,
    normalizeTextArray,
} from "./canonical-subscription-filter";

export interface NewConcessionsFilterInput {
    readonly concessionName?: string;
    readonly concedentName?: string;
    readonly concessionaireName?: string;
    readonly concessionKinds?: readonly string[];
    readonly subjectTypes?: readonly string[];
    readonly districtIds?: readonly string[];
    readonly municipalityIds?: readonly string[];
    readonly settlementIds?: readonly string[];
    readonly isAboveEuropeanThreshold?: boolean;
    readonly hasRelatedProcedure?: boolean;
}

export interface CanonicalNewConcessionsFilter {
    readonly concessionName: string | null;
    readonly concedentName: string | null;
    readonly concessionaireName: string | null;
    readonly concessionKinds: readonly string[];
    readonly subjectTypes: readonly string[];
    readonly districtIds: readonly string[];
    readonly municipalityIds: readonly string[];
    readonly settlementIds: readonly string[];
    readonly isAboveEuropeanThreshold: boolean | null;
    readonly hasRelatedProcedure: boolean | null;
}

export interface ConcessionChangesFilter {
    readonly concessionId: string;
}

export function canonicalizeNewConcessionsFilter(
    input: NewConcessionsFilterInput,
): CanonicalNewConcessionsFilter {
    return {
        concessionName: normalizeText(input.concessionName),
        concedentName: normalizeText(input.concedentName),
        concessionaireName: normalizeText(input.concessionaireName),
        concessionKinds: normalizeTextArray(input.concessionKinds),
        subjectTypes: normalizeTextArray(input.subjectTypes),
        districtIds: normalizeTextArray(input.districtIds),
        municipalityIds: normalizeTextArray(input.municipalityIds),
        settlementIds: normalizeTextArray(input.settlementIds),
        isAboveEuropeanThreshold: input.isAboveEuropeanThreshold ?? null,
        hasRelatedProcedure: input.hasRelatedProcedure ?? null,
    };
}

export function canonicalizeConcessionChangesFilter(
    concessionId: string,
): ConcessionChangesFilter {
    return { concessionId: concessionId.trim() };
}
