import type { ValidationIssue } from "../result";
import { createValidationIssue, type ValidationPath } from "./validation-issue";
import { validationKeywords } from "./validation-keywords";

export type ValidateSha256HashInput = {
    readonly path: ValidationPath;
    readonly value: string | null | undefined;
    readonly isRequired?: boolean;
};

const sha256Base64Pattern = /^[A-Za-z0-9+/]{43}=$/;

export function validateSha256Hash({
    path,
    value,
    isRequired = true,
}: ValidateSha256HashInput): readonly ValidationIssue[] {
    const normalizedValue = value?.trim();

    if (!normalizedValue) {
        return isRequired
            ? [createValidationIssue(path, validationKeywords.required)]
            : [];
    }

    if (!sha256Base64Pattern.test(normalizedValue)) {
        return [
            createValidationIssue(path, validationKeywords.invalidSha256Hash),
        ];
    }

    return [];
}
