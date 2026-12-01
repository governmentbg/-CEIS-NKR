export type Result<TValue = undefined> = SuccessResult<TValue> | FailureResult;

export type SuccessResult<TValue = undefined> = {
    readonly isSuccess: true;
} & ([TValue] extends [undefined] ? object : { readonly value: TValue });

export type FailureResult = {
    readonly isSuccess: false;
    readonly error: ResultError;
};

export type ResultError = {
    readonly kind: ResultErrorKind;
    readonly messageKeyword: string;
    readonly issues?: readonly ValidationIssue[];
    readonly resource?: string;
};

export const failureKind = {
    validation: "validation",
    notFound: "not_found",
    state: "state",
} as const;

export type ResultErrorKind = (typeof failureKind)[keyof typeof failureKind];

export type ValidationIssue = {
    readonly path: readonly ValidationIssuePathSegment[];
    readonly messageKeyword: string;
};

export type ValidationIssuePathSegment = string | number;

export function success(): Result;
export function success<TValue>(value: TValue): Result<TValue>;
export function success<TValue>(
    ...args: [] | [TValue]
): Result<TValue> | Result {
    if (args.length === 0) {
        return {
            isSuccess: true,
        };
    }

    return {
        isSuccess: true,
        value: args[0],
    } as Result<TValue>;
}

export function failure(error: ResultError): FailureResult {
    return {
        isSuccess: false,
        error,
    };
}

// Reads the value out of a success result. `SuccessResult<TValue>` conditionally
// omits `value` when `TValue` is `undefined`, so the property is not directly
// accessible in generic code; this centralizes that one unavoidable cast instead
// of repeating it at every call site.
export function successValue<TValue>(result: SuccessResult<TValue>): TValue {
    return (result as { readonly value?: TValue }).value as TValue;
}

export function pathMatches(
    actual: readonly ValidationIssuePathSegment[],
    expected: readonly ValidationIssuePathSegment[],
): boolean {
    return (
        actual.length === expected.length &&
        actual.every((segment, index) => segment === expected[index])
    );
}
