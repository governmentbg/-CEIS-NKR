import type { ValidationIssue } from "../result";
import { validatePresence } from "./validate-presence";
import { createValidationIssue, type ValidationPath } from "./validation-issue";
import { validationKeywords } from "./validation-keywords";

export type ValidateRequiredTextInput = {
    readonly path: ValidationPath;
    readonly value: string | null | undefined;
    readonly maxLength: number;
};

export function validateRequiredText({
    path,
    value,
    maxLength,
}: ValidateRequiredTextInput): readonly ValidationIssue[] {
    const presenceIssues = validatePresence({ path, value });
    if (presenceIssues.length > 0) return presenceIssues;

    const normalizedValue = (value as string).trim();

    if (normalizedValue.length > maxLength) {
        return [
            createValidationIssue(
                path,
                `${validationKeywords.maxLength}|max:${maxLength}`,
            ),
        ];
    }

    return [];
}
