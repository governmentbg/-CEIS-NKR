import type { ValidationIssue } from "../result";
import { createValidationIssue, type ValidationPath } from "./validation-issue";
import { validationKeywords } from "./validation-keywords";

export type ValidateBulgarianEikInput = {
    readonly path: ValidationPath;
    readonly value: string | null | undefined;
    readonly isRequired?: boolean;
};

const eikPattern = /^\d{9}$/;
const firstPassWeights = [1, 2, 3, 4, 5, 6, 7, 8] as const;
const secondPassWeights = [3, 4, 5, 6, 7, 8, 9, 10] as const;

export function validateBulgarianEik({
    path,
    value,
    isRequired = true,
}: ValidateBulgarianEikInput): readonly ValidationIssue[] {
    const normalizedValue = value?.trim();

    if (!normalizedValue) {
        return isRequired
            ? [createValidationIssue(path, validationKeywords.required)]
            : [];
    }

    if (!eikPattern.test(normalizedValue)) {
        return [createValidationIssue(path, validationKeywords.invalidEik)];
    }

    if (calculateChecksum(normalizedValue) !== Number(normalizedValue[8])) {
        return [createValidationIssue(path, validationKeywords.invalidEik)];
    }

    return [];
}

// The Bulstat checksum for a 9-digit number: weights 1..8 modulo 11, falling
// back to weights 3..10 when the first pass yields 10, and to 0 when the second
// pass does too.
function calculateChecksum(eik: string): number {
    const firstPassRemainder = weightedRemainder(eik, firstPassWeights);
    if (firstPassRemainder !== 10) {
        return firstPassRemainder;
    }

    const secondPassRemainder = weightedRemainder(eik, secondPassWeights);

    return secondPassRemainder === 10 ? 0 : secondPassRemainder;
}

function weightedRemainder(eik: string, weights: readonly number[]): number {
    const weightedSum = weights.reduce(
        (sum, weight, index) => sum + weight * Number(eik[index]),
        0,
    );

    return weightedSum % 11;
}
