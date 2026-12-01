export type PublicationFormAnswerKey = `${string}#${string}`;

export type PublicationFormAnswerValue = string | string[];

export interface PublicationFormAnswers {
    readonly formKey: string;
    readonly providerVersion: string;
    readonly values: Record<
        PublicationFormAnswerKey,
        PublicationFormAnswerValue
    >;
    readonly repeatableInstances: Record<string, number>;
}

// A hard ceiling on the rows any repeatable section can claim, well above what a
// real notice carries. Instance counts arrive from an internet-facing action and
// are materialized with `Array.from({ length: count })` on both the client and
// the server, so an unbounded count is an allocation an author chooses.
// Deliberately not a section's `maxInstances`, which is a per-section editor
// limit rather than a system bound.
export const maxRepeatableInstances = 1000;

// A stored answers snapshot is a JSON column, so its shape is a claim rather
// than a guarantee: a row written by an older schema, or by hand, reaches the
// reader as `unknown`. Callers that render from a snapshot resolve the form's
// provider and schema out of it, so a malformed one must be rejected where it is
// read instead of failing deep inside the rendering.
export function parsePublicationFormAnswers(
    value: unknown,
): PublicationFormAnswers | null {
    if (typeof value !== "object" || value === null) {
        return null;
    }

    const candidate = value as Partial<PublicationFormAnswers>;

    const hasRequiredShape =
        typeof candidate.formKey === "string" &&
        candidate.formKey.length > 0 &&
        typeof candidate.providerVersion === "string" &&
        candidate.providerVersion.length > 0 &&
        isRecordOf(candidate.values, isAnswerValue) &&
        isRecordOf(candidate.repeatableInstances, isInstanceCount);

    return hasRequiredShape ? (candidate as PublicationFormAnswers) : null;
}

function isRecordOf(
    value: unknown,
    isValidEntry: (entry: unknown) => boolean,
): boolean {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        return false;
    }

    return Object.values(value).every(isValidEntry);
}

function isAnswerValue(value: unknown): boolean {
    return (
        typeof value === "string" ||
        (Array.isArray(value) &&
            value.every((item) => typeof item === "string"))
    );
}

function isInstanceCount(value: unknown): boolean {
    return Number.isInteger(value) && (value as number) >= 0;
}

const rootInstancePath = "0";

const answerKeyPattern = /^[^#]+#\d+(?:\.\d+)*$/;

export function answerKey(
    nodeId: string,
    instancePath: string = rootInstancePath,
): PublicationFormAnswerKey {
    return `${nodeId}#${instancePath}`;
}

export function isValidAnswerKey(key: string): key is PublicationFormAnswerKey {
    return answerKeyPattern.test(key);
}

export function parseAnswerKey(key: PublicationFormAnswerKey): {
    readonly nodeId: string;
    readonly instancePath: string;
} {
    const separatorIndex = key.indexOf("#");

    return {
        nodeId: key.slice(0, separatorIndex),
        instancePath: key.slice(separatorIndex + 1),
    };
}

// A repeatable section renders once per parent row, so its instance count is
// scoped to the parent instance path — otherwise nested repeatables would share
// a single count across every parent row.
export function repeatableInstanceKey(
    sectionId: string,
    instancePath: string,
): string {
    return `${sectionId}#${instancePath}`;
}

// Publishers reject values with leading or trailing whitespace, and an author
// cannot see a trailing space in a text box, so every stored value is trimmed
// rather than reported back as a validation error.
export function trimAnswerValues(
    answers: PublicationFormAnswers,
): PublicationFormAnswers {
    const values = Object.fromEntries(
        Object.entries(answers.values).map(([key, value]) => [
            key,
            Array.isArray(value)
                ? value.map((item) => item.trim())
                : value.trim(),
        ]),
    ) as Record<PublicationFormAnswerKey, PublicationFormAnswerValue>;

    return { ...answers, values };
}

// Structural equality of the filled content (values + repeatable counts),
// independent of key order. Used to decide whether a bound-value refresh
// actually changed anything — an unchanged form keeps its ReadyToSubmit
// certification, a changed one must be revalidated.
export function areAnswersEquivalent(
    left: PublicationFormAnswers,
    right: PublicationFormAnswers,
): boolean {
    return (
        left === right ||
        (haveEqualValues(left.values, right.values) &&
            haveEqualCounts(
                left.repeatableInstances,
                right.repeatableInstances,
            ))
    );
}

function haveEqualValues(
    left: Record<PublicationFormAnswerKey, PublicationFormAnswerValue>,
    right: Record<PublicationFormAnswerKey, PublicationFormAnswerValue>,
): boolean {
    const leftKeys = Object.keys(left) as PublicationFormAnswerKey[];

    if (leftKeys.length !== Object.keys(right).length) {
        return false;
    }

    return leftKeys.every((key) => haveEqualValue(left[key], right[key]));
}

function haveEqualValue(
    left: PublicationFormAnswerValue | undefined,
    right: PublicationFormAnswerValue | undefined,
): boolean {
    if (Array.isArray(left) && Array.isArray(right)) {
        return (
            left.length === right.length &&
            left.every((item, index) => item === right[index])
        );
    }

    return left === right;
}

function haveEqualCounts(
    left: Record<string, number>,
    right: Record<string, number>,
): boolean {
    const leftKeys = Object.keys(left);

    return (
        leftKeys.length === Object.keys(right).length &&
        leftKeys.every((key) => left[key] === right[key])
    );
}
