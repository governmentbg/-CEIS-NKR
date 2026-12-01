import type { ValidationIssue } from "../result";
import { createValidationIssue, type ValidationPath } from "./validation-issue";
import { validationKeywords } from "./validation-keywords";

export type ValidatePresenceInput = {
    readonly path: ValidationPath;
    readonly value: unknown;
};

export function validatePresence({
    path,
    value,
}: ValidatePresenceInput): readonly ValidationIssue[] {
    if (value === null || value === undefined) {
        return [createValidationIssue(path, validationKeywords.required)];
    }
    if (typeof value === "string" && !value.trim()) {
        return [createValidationIssue(path, validationKeywords.required)];
    }
    if (Array.isArray(value) && value.length === 0) {
        return [createValidationIssue(path, validationKeywords.required)];
    }
    return [];
}
