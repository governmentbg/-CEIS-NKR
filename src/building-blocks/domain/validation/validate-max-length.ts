import type { ValidationIssue } from "../result";
import { createValidationIssue, type ValidationPath } from "./validation-issue";
import { validationKeywords } from "./validation-keywords";

export type ValidateMaxLengthInput = {
    readonly path: ValidationPath;
    readonly value: string | null | undefined;
    readonly maxLength: number;
};

export function validateMaxLength({
    path,
    value,
    maxLength,
}: ValidateMaxLengthInput): readonly ValidationIssue[] {
    if (value == null) {
        return [];
    }

    if (value.trim().length > maxLength) {
        return [
            createValidationIssue(
                path,
                `${validationKeywords.maxLength}|max:${maxLength}`,
            ),
        ];
    }

    return [];
}
