import type { ValidationIssue, ValidationIssuePathSegment } from "../result";

export type ValidationPath = readonly ValidationIssuePathSegment[];

export function createValidationIssue(
    path: ValidationPath,
    messageKeyword: string,
): ValidationIssue {
    return {
        path,
        messageKeyword,
    };
}
