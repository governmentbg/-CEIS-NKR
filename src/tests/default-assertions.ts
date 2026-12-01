import { expect } from "vitest";

import {
    type FailureResult,
    pathMatches,
    type Result,
    type ResultErrorKind,
    type SuccessResult,
    type ValidationIssue,
    type ValidationIssuePathSegment,
} from "@/building-blocks/domain/result";

type ExpectFailureOptions = {
    // When set, asserts the error's kind matches.
    readonly kind?: ResultErrorKind;
    // When set, asserts a validation issue exists for each of these paths.
    readonly issuePaths?: readonly (readonly ValidationIssuePathSegment[])[];
};

// Finds the first validation issue whose path matches, or undefined.
function findIssue(
    issues: readonly ValidationIssue[] | undefined,
    path: readonly ValidationIssuePathSegment[],
): ValidationIssue | undefined {
    return issues?.find((issue) => pathMatches(issue.path, path));
}

// Asserts a Result succeeded and, when it carries a value, that the value is
// present (not null or undefined). Narrows the type to the success branch, so
// callers can read `result.value` afterwards without a manual guard.
export function expectSuccessResult<TValue>(
    result: Result<TValue>,
): asserts result is SuccessResult<TValue> {
    expect(result.isSuccess).toBe(true);

    const valueHolder = result as { value?: unknown };
    if ("value" in valueHolder) {
        expect(valueHolder.value).not.toBeNull();
        expect(valueHolder.value).not.toBeUndefined();
    }
}

// Asserts a submission reached the provider and returns the external notice id
// the follow-up steps drive the provider with. A fixture that has not got that
// far is an arrangement failure, so it throws rather than returning a value the
// caller would have to guard again.
export function expectSubmittedExternalId(
    submission: {
        readonly status: string;
        readonly externalId: string | null;
    } | null,
    message = "Expected a submission awaiting publication.",
): string {
    if (submission?.status !== "submitted" || !submission.externalId) {
        throw new Error(message);
    }

    return submission.externalId;
}

// Asserts a Result failed and carries an error. Narrows the type to the failure
// branch, so callers can read `result.error` afterwards without a manual guard.
export function expectFailureResult<TValue>(
    result: Result<TValue>,
    options: ExpectFailureOptions = {},
): asserts result is FailureResult {
    expect(result.isSuccess).toBe(false);

    if (result.isSuccess) {
        return;
    }

    expect(result.error).toBeDefined();

    if (options.kind !== undefined) {
        expect(result.error.kind).toBe(options.kind);
    }

    for (const path of options.issuePaths ?? []) {
        expect(findIssue(result.error.issues, path)).toBeDefined();
    }
}
