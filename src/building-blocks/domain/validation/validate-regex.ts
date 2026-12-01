import type { ValidationIssue } from "../result";
import { createValidationIssue, type ValidationPath } from "./validation-issue";
import { validationKeywords } from "./validation-keywords";

export type ValidateRegexInput = {
    readonly path: ValidationPath;
    readonly value: string | null | undefined;
    readonly regex: RegExp;
    readonly messageKeyword: string;
    readonly isRequired: boolean;
};

export function validateRegex({
    path,
    value,
    regex,
    messageKeyword,
    isRequired,
}: ValidateRegexInput): readonly ValidationIssue[] {
    const normalizedValue = value?.trim();

    if (!normalizedValue) {
        return isRequired
            ? [createValidationIssue(path, validationKeywords.required)]
            : [];
    }

    if (!regex.test(normalizedValue)) {
        return [createValidationIssue(path, messageKeyword)];
    }

    return [];
}
