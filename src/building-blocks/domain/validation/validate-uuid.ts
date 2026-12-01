import type { ValidationIssue } from "../result";
import { createValidationIssue, type ValidationPath } from "./validation-issue";
import { validationKeywords } from "./validation-keywords";

export type ValidateUuIdInput = {
    readonly path: ValidationPath;
    readonly value: string | null | undefined;
    readonly isRequired: boolean;
};

const uuIdPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validateUuId({
    path,
    value,
    isRequired,
}: ValidateUuIdInput): readonly ValidationIssue[] {
    const normalizedValue = value?.trim();

    if (!normalizedValue) {
        return isRequired
            ? [createValidationIssue(path, validationKeywords.required)]
            : [];
    }

    if (!uuIdPattern.test(normalizedValue)) {
        return [createValidationIssue(path, validationKeywords.invalidUuid)];
    }

    return [];
}
