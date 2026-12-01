import type { ValidationIssue } from "../result";
import { createValidationIssue, type ValidationPath } from "./validation-issue";
import { validationKeywords } from "./validation-keywords";

type ValidateNumberInput = {
    readonly path: ValidationPath;
    readonly value: number | null | undefined;
    readonly min: number;
    readonly max: number;
    readonly integer?: boolean;
    readonly maxDecimalPlaces?: number;
    readonly isRequired?: boolean;
};

export function validateNumber({
    path,
    value,
    min,
    max,
    integer = true,
    maxDecimalPlaces,
    isRequired = true,
}: ValidateNumberInput): readonly ValidationIssue[] {
    if (value === null || value === undefined) {
        return isRequired
            ? [createValidationIssue(path, validationKeywords.required)]
            : [];
    }

    if (!Number.isFinite(value) || (integer && !Number.isInteger(value))) {
        return [createValidationIssue(path, validationKeywords.invalidNumber)];
    }

    if (
        maxDecimalPlaces !== undefined &&
        countDecimalPlaces(value) > maxDecimalPlaces
    ) {
        return [createValidationIssue(path, validationKeywords.invalidNumber)];
    }

    if (value < min) {
        return [createValidationIssue(path, validationKeywords.minNumber)];
    }

    if (value > max) {
        return [createValidationIssue(path, validationKeywords.maxNumber)];
    }

    return [];
}

function countDecimalPlaces(value: number): number {
    if (Number.isInteger(value)) {
        return 0;
    }

    const text = value.toString();
    const exponentMatch = text.match(/^(\d+)(?:\.(\d+))?e([+-]?\d+)$/i);
    if (exponentMatch) {
        const [, , fraction = "", exponentText] = exponentMatch;
        const exponent = Number(exponentText);
        return Math.max(0, fraction.length - exponent);
    }

    const [, fraction = ""] = text.split(".");
    return fraction.length;
}
