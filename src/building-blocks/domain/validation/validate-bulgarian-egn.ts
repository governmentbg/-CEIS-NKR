import type { ValidationIssue } from "../result";
import { createValidationIssue, type ValidationPath } from "./validation-issue";
import { validationKeywords } from "./validation-keywords";

export type ValidateBulgarianEgnInput = {
    readonly path: ValidationPath;
    readonly value: string | null | undefined;
    readonly isRequired?: boolean;
};

const egnPattern = /^\d{10}$/;
const egnChecksumWeights = [2, 4, 8, 5, 10, 9, 7, 3, 6] as const;

export function validateBulgarianEgn({
    path,
    value,
    isRequired = true,
}: ValidateBulgarianEgnInput): readonly ValidationIssue[] {
    const normalizedValue = value?.trim();

    if (!normalizedValue) {
        return isRequired
            ? [createValidationIssue(path, validationKeywords.required)]
            : [];
    }

    if (!egnPattern.test(normalizedValue)) {
        return [createValidationIssue(path, validationKeywords.invalidEgn)];
    }

    if (
        !hasValidBirthDate(normalizedValue) ||
        !hasValidChecksum(normalizedValue)
    ) {
        return [createValidationIssue(path, validationKeywords.invalidEgn)];
    }

    return [];
}

// The first six digits are the birth date as YYMMDD, with the century encoded in
// the month: +40 for the 2000s and +20 for the 1800s, leaving 1..12 for the
// 1900s. A number whose date does not exist is not a personal number, whatever
// its checksum says.
function hasValidBirthDate(egn: string): boolean {
    const yearDigits = Number(egn.slice(0, 2));
    const monthDigits = Number(egn.slice(2, 4));
    const day = Number(egn.slice(4, 6));

    const { century, month } = resolveCenturyAndMonth(monthDigits);

    if (month < 1 || month > 12) {
        return false;
    }

    const year = century + yearDigits;
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

    return day >= 1 && day <= daysInMonth;
}

function resolveCenturyAndMonth(monthDigits: number): {
    readonly century: number;
    readonly month: number;
} {
    if (monthDigits > 40) {
        return { century: 2000, month: monthDigits - 40 };
    }

    if (monthDigits > 20) {
        return { century: 1800, month: monthDigits - 20 };
    }

    return { century: 1900, month: monthDigits };
}

function hasValidChecksum(egn: string): boolean {
    const weightedSum = egnChecksumWeights.reduce(
        (sum, weight, index) => sum + weight * Number(egn[index]),
        0,
    );
    const remainder = weightedSum % 11;
    const expectedChecksum = remainder === 10 ? 0 : remainder;

    return expectedChecksum === Number(egn[9]);
}
