import type { Result, ResultError } from "../../domain/result";

// Server validation issues carry segmented paths (e.g.
// `["entryConditions", 0, "conditionText"]`), but the form inputs use dotted
// names (`entryConditions.0.conditionText`). The inline field-error lookup
// matches a field name against the issue path exactly, so segmented paths never
// match a dotted name and the error would silently vanish. Collapsing each path
// to a single dotted segment makes both the top-level and array-row errors line
// up with their inputs.
function toFieldNameError(error: ResultError): ResultError {
    if (!error.issues) {
        return error;
    }

    return {
        ...error,
        issues: error.issues.map((issue) => ({
            ...issue,
            path: issue.path.length === 0 ? [] : [issue.path.join(".")],
        })),
    };
}

export function toFieldNameIssuePaths<TValue>(
    result: Result<TValue>,
): Result<TValue> {
    return result.isSuccess
        ? result
        : { ...result, error: toFieldNameError(result.error) };
}
