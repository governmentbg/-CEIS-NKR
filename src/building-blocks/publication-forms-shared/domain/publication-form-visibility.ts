import { parseDecimalInput } from "../../application/format";
import {
    answerKey,
    type PublicationFormAnswers,
    type PublicationFormAnswerValue,
} from "./publication-form-answers";

export type VisibilityComparator = "<" | ">" | "<=" | ">=" | "==" | "!=";

// A field the SDK condition refers to. `absolute` marks a leading-slash path
// (e.g. `count(/BT-137-Lot)`), which is resolved across the whole notice rather
// than relative to the current instance.
export interface VisibilityFieldRef {
    readonly id: string;
    readonly absolute: boolean;
}

// The left side of a numeric comparison: the number of materialized instances
// of a field (`count(...)`), the field's own value read as a number, or the
// total of that field's values across every materialized instance (`sum(...)`,
// e.g. award-criteria weights).
export type VisibilityNumericTerm =
    | { readonly fn: "count"; readonly field: VisibilityFieldRef }
    | { readonly fn: "value"; readonly field: VisibilityFieldRef }
    | { readonly fn: "sum"; readonly field: VisibilityFieldRef };

// How the two sides of a field-to-field comparison are read. `date` parses
// `YYYY-MM-DD` into a calendar day so the offset counts days; `number` reads
// the value numerically and the offset is added as-is.
export type VisibilityFieldValueKind = "date" | "number";

// One side of a field-to-field comparison: a field's value, or the calendar day
// the evaluation is performed on, plus an optional offset added before comparing
// (days for `date`). The reference day comes from the caller rather than the
// clock, so the same answers evaluated on the server and in the browser compare
// against the same day.
export type VisibilityCompareOperand =
    | { readonly field: VisibilityFieldRef; readonly offset?: number }
    | { readonly today: true; readonly offset?: number };

// A serializable boolean predicate compiled from an eForms EFX condition. It is
// evaluated against the current answers to decide whether a node is shown.
export type VisibilityPredicate =
    | {
          readonly op: "and" | "or";
          readonly operands: readonly VisibilityPredicate[];
      }
    | { readonly op: "not"; readonly operand: VisibilityPredicate }
    | { readonly op: "present" | "absent"; readonly field: VisibilityFieldRef }
    | {
          readonly op: "eq" | "ne";
          readonly field: VisibilityFieldRef;
          readonly value: string;
      }
    | {
          readonly op: "in" | "notIn";
          readonly field: VisibilityFieldRef;
          readonly values: readonly string[];
      }
    | {
          readonly op: "inField" | "notInField";
          readonly field: VisibilityFieldRef;
          readonly other: VisibilityFieldRef;
      }
    | {
          readonly op: "compare";
          readonly term: VisibilityNumericTerm;
          readonly cmp: VisibilityComparator;
          readonly value: number;
      }
    // Compares one field against another field or against the current day rather
    // than against a literal, e.g. "the submission deadline is at least 25 days
    // after the state gazette submission date" or "the submission deadline is
    // still in the future". Unanswered or unparseable operands make it false, the
    // way `compare` treats a non-numeric value.
    | {
          readonly op: "compareFields";
          readonly valueKind: VisibilityFieldValueKind;
          readonly left: VisibilityCompareOperand;
          readonly cmp: VisibilityComparator;
          readonly right: VisibilityCompareOperand;
      };

// Resolves field values out of the answers for the evaluator. Lookups compute
// on demand — the aggregate scans (`count`/`allValues`) only run for the handful
// of predicates that need them.
export interface VisibilityContext {
    valuesAt(
        fieldRef: VisibilityFieldRef,
        instancePath: string,
    ): readonly string[];
    present(fieldRef: VisibilityFieldRef, instancePath: string): boolean;
    count(fieldRef: VisibilityFieldRef, instancePath: string): number;
    // Totals the field across every materialized instance in scope. Returns NaN
    // when any contributing value is non-numeric, so a malformed entry fails the
    // comparison rather than silently counting as zero.
    sum(fieldRef: VisibilityFieldRef, instancePath: string): number;
    allValues(fieldRef: VisibilityFieldRef): readonly string[];
    // The Bulgarian calendar day the evaluation is performed on, or null when
    // the caller supplied no reference date — a predicate comparing against it
    // is then unsatisfiable rather than silently reading the clock.
    today(): number | null;
}

const rootInstancePath = "0";

// The registry operates nationally in Bulgaria, so "today" is the Bulgarian
// calendar day. Were it read off the UTC instant, the day would turn over two or
// three hours early for everyone answering after local midnight.
const registryTimeZone = "Europe/Sofia";

function normalizeValue(
    value: PublicationFormAnswerValue | undefined,
): string[] {
    const values = Array.isArray(value) ? value : [value];

    return values.filter(
        (item): item is string =>
            typeof item === "string" && item.trim().length > 0,
    );
}

// Walks up the instance-path ancestry ("0.1.2" → "0.1" → "0") so a field can be
// read from the closest materialized ancestor when it is not answered at the
// current, deeper instance, then down into the rows below it.
//
// The downward reach is not symmetry for its own sake: a relative reference is
// scoped to the node the referring field sits on, and eForms points several
// gates at a field the SDK lays out in a repeatable child row of that node —
// BT-145-Contract, the contract conclusion date TED requires, is gated on
// BT-3202-Contract, which lives in the contract's own tender-reference row. TED
// evaluates the same condition as XPath over the notice, where that child
// element is in scope, so resolving upwards alone hides a field TED then
// demands. `count`/`sum` already scope this way.
function resolveRelativeValues(
    answers: PublicationFormAnswers,
    fieldId: string,
    instancePath: string,
): string[] {
    const segments = instancePath.split(".");

    for (let depth = segments.length; depth >= 1; depth -= 1) {
        const path = segments.slice(0, depth).join(".");
        const raw = answers.values[answerKey(fieldId, path)];

        if (raw !== undefined) {
            return normalizeValue(raw);
        }
    }

    return resolveDescendantValues(answers, fieldId, instancePath);
}

// Every value the field carries in a row below this instance. Read only once the
// instance itself and its ancestry hold no answer, so a value at the referring
// field's own depth always wins over a deeper one.
function resolveDescendantValues(
    answers: PublicationFormAnswers,
    fieldId: string,
    instancePath: string,
): string[] {
    const prefix = `${fieldId}#${instancePath}.`;
    const collected: string[] = [];

    for (const [key, value] of Object.entries(answers.values)) {
        if (key.startsWith(prefix)) {
            collected.push(...normalizeValue(value));
        }
    }

    return collected;
}

// Counts the distinct materialized instances of a field. A `scopePath` limits
// the scan to instances at or below the current instance (relative `count(...)`);
// omitting it counts across the whole notice (absolute `count(/...)`).
function countInstances(
    answers: PublicationFormAnswers,
    fieldId: string,
    scopePath: string | undefined,
): number {
    const instances = new Set<string>();

    for (const [key, value] of Object.entries(answers.values)) {
        if (
            key.slice(0, key.indexOf("#")) !== fieldId ||
            normalizeValue(value).length === 0
        ) {
            continue;
        }

        const instancePath = key.slice(key.indexOf("#") + 1);

        if (
            scopePath === undefined ||
            instancePath === scopePath ||
            instancePath.startsWith(`${scopePath}.`)
        ) {
            instances.add(instancePath);
        }
    }

    return instances.size;
}

// Totals a field across the materialized instances in scope, using the same
// scoping rule as `countInstances`. Any non-numeric contribution makes the whole
// sum NaN.
function sumInstances(
    answers: PublicationFormAnswers,
    fieldId: string,
    scopePath: string | undefined,
): number {
    let total = 0;

    for (const [key, value] of Object.entries(answers.values)) {
        if (key.slice(0, key.indexOf("#")) !== fieldId) {
            continue;
        }

        const instancePath = key.slice(key.indexOf("#") + 1);

        if (
            scopePath !== undefined &&
            instancePath !== scopePath &&
            !instancePath.startsWith(`${scopePath}.`)
        ) {
            continue;
        }

        for (const entry of normalizeValue(value)) {
            total += parseDecimalInput(entry) ?? Number.NaN;
        }
    }

    return total;
}

function collectAllValues(
    answers: PublicationFormAnswers,
    fieldId: string,
): string[] {
    const collected: string[] = [];

    for (const [key, value] of Object.entries(answers.values)) {
        if (key.slice(0, key.indexOf("#")) === fieldId) {
            collected.push(...normalizeValue(value));
        }
    }

    return collected;
}

// `presetValues` maps a node id to the fixed value the SDK prefills into that
// hidden field. An unanswered preset field reads as that value — matching the
// TED editor, where such fields are always filled — so the visible fields
// gated on them are not locked away forever. `referenceDate` is the day a
// predicate comparing against "today" is evaluated on; callers that evaluate no
// such predicate omit it.
export function createVisibilityContext(
    answers: PublicationFormAnswers,
    presetValues?: Readonly<Record<string, string>>,
    referenceDate?: string,
): VisibilityContext {
    const referenceDay =
        referenceDate === undefined ? null : resolveReferenceDay(referenceDate);

    return {
        valuesAt(fieldRef, instancePath) {
            const resolved = fieldRef.absolute
                ? collectAllValues(answers, fieldRef.id)
                : resolveRelativeValues(answers, fieldRef.id, instancePath);

            if (resolved.length > 0) {
                return resolved;
            }

            const preset = presetValues?.[fieldRef.id];

            return preset != null ? [preset] : resolved;
        },
        present(fieldRef, instancePath) {
            return this.valuesAt(fieldRef, instancePath).length > 0;
        },
        count(fieldRef, instancePath) {
            return countInstances(
                answers,
                fieldRef.id,
                fieldRef.absolute ? undefined : instancePath,
            );
        },
        sum(fieldRef, instancePath) {
            return sumInstances(
                answers,
                fieldRef.id,
                fieldRef.absolute ? undefined : instancePath,
            );
        },
        allValues(fieldRef) {
            return collectAllValues(answers, fieldRef.id);
        },
        today() {
            return referenceDay;
        },
    };
}

function compareNumbers(
    left: number,
    cmp: VisibilityComparator,
    right: number,
): boolean {
    switch (cmp) {
        case "<":
            return left < right;
        case ">":
            return left > right;
        case "<=":
            return left <= right;
        case ">=":
            return left >= right;
        case "==":
            return left === right;
        case "!=":
            return left !== right;
    }
}

// Reads a `YYYY-MM-DD` answer as a whole number of days, so a day offset is
// plain addition and the comparison stays on calendar days. Rejects a value
// whose parts do not round-trip (e.g. month 13), and tolerates a trailing time
// component. Deterministic: no clock is read.
function parseCalendarDay(value: string): number | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());

    if (!match) {
        return null;
    }

    const [year, month, day] = [
        Number(match[1]),
        Number(match[2]),
        Number(match[3]),
    ];
    const utc = Date.UTC(year, month - 1, day);
    const parsed = new Date(utc);

    if (
        parsed.getUTCFullYear() !== year ||
        parsed.getUTCMonth() !== month - 1 ||
        parsed.getUTCDate() !== day
    ) {
        return null;
    }

    return utc / 86_400_000;
}

const registryDayFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: registryTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
});

// The reference date a caller supplies is an instant (`checkedAt`), so it is
// read as the Bulgarian calendar day that instant falls on. A value that is not
// an instant at all falls back to its leading `YYYY-MM-DD`, which already names
// a calendar day.
function resolveReferenceDay(referenceDate: string): number | null {
    const instant = new Date(referenceDate.trim());

    if (Number.isNaN(instant.getTime())) {
        return parseCalendarDay(referenceDate);
    }

    const parts = registryDayFormatter.formatToParts(instant);
    const partValue = (type: Intl.DateTimeFormatPartTypes): string =>
        parts.find((part) => part.type === type)?.value ?? "";

    return parseCalendarDay(
        `${partValue("year")}-${partValue("month")}-${partValue("day")}`,
    );
}

// Every field id a predicate reads, so a caller can validate that each one
// resolves to a node, or collect the fields whose answers a predicate depends
// on. Kept beside the predicate definition: a new operator has to be handled
// here too, and the `never` guard makes leaving it out a compile error.
export function collectPredicateFieldIds(
    predicate: VisibilityPredicate,
    into: Set<string>,
): void {
    switch (predicate.op) {
        case "and":
        case "or":
            for (const operand of predicate.operands) {
                collectPredicateFieldIds(operand, into);
            }
            break;
        case "not":
            collectPredicateFieldIds(predicate.operand, into);
            break;
        case "compare":
            into.add(predicate.term.field.id);
            break;
        case "inField":
        case "notInField":
            into.add(predicate.field.id);
            into.add(predicate.other.id);
            break;
        case "compareFields":
            for (const operand of [predicate.left, predicate.right]) {
                if ("field" in operand) {
                    into.add(operand.field.id);
                }
            }
            break;
        case "present":
        case "absent":
        case "eq":
        case "ne":
        case "in":
        case "notIn":
            into.add(predicate.field.id);
            break;
        default: {
            const unsupported: never = predicate;

            throw new Error(
                `Unsupported visibility predicate: ${JSON.stringify(unsupported)}.`,
            );
        }
    }
}

function resolveNumericTerm(
    term: VisibilityNumericTerm,
    context: VisibilityContext,
    instancePath: string,
): number {
    switch (term.fn) {
        case "count":
            return context.count(term.field, instancePath);
        case "sum":
            return context.sum(term.field, instancePath);
        case "value":
            return (
                parseDecimalInput(
                    context.valuesAt(term.field, instancePath)[0] ?? "",
                ) ?? Number.NaN
            );
    }
}

function resolveCompareOperand(
    operand: VisibilityCompareOperand,
    valueKind: VisibilityFieldValueKind,
    context: VisibilityContext,
    instancePath: string,
): number | null {
    if ("today" in operand) {
        const today = valueKind === "date" ? context.today() : null;

        return today === null ? null : today + (operand.offset ?? 0);
    }

    const raw = context.valuesAt(operand.field, instancePath)[0];

    if (raw === undefined) {
        return null;
    }

    const base =
        valueKind === "date" ? parseCalendarDay(raw) : parseDecimalInput(raw);

    if (base === null) {
        return null;
    }

    return base + (operand.offset ?? 0);
}

function intersects(
    left: readonly string[],
    right: readonly string[],
): boolean {
    const set = new Set(right);

    return left.some((value) => set.has(value));
}

export function isOptionVisible(
    option: {
        readonly visibleWhen?: VisibilityPredicate;
        readonly printOnly?: boolean;
    },
    context: VisibilityContext,
    instancePath: string = rootInstancePath,
): boolean {
    if (option.printOnly) {
        return false;
    }

    return option.visibleWhen
        ? evaluateVisibilityPredicate(option.visibleWhen, context, instancePath)
        : true;
}

export function evaluateVisibilityPredicate(
    predicate: VisibilityPredicate,
    context: VisibilityContext,
    instancePath: string = rootInstancePath,
): boolean {
    switch (predicate.op) {
        case "and":
            return predicate.operands.every((operand) =>
                evaluateVisibilityPredicate(operand, context, instancePath),
            );
        case "or":
            return predicate.operands.some((operand) =>
                evaluateVisibilityPredicate(operand, context, instancePath),
            );
        case "not":
            return !evaluateVisibilityPredicate(
                predicate.operand,
                context,
                instancePath,
            );
        case "present":
            return context.present(predicate.field, instancePath);
        case "absent":
            return !context.present(predicate.field, instancePath);
        case "eq":
            return context
                .valuesAt(predicate.field, instancePath)
                .includes(predicate.value);
        case "ne":
            return !context
                .valuesAt(predicate.field, instancePath)
                .includes(predicate.value);
        case "in":
            return intersects(
                context.valuesAt(predicate.field, instancePath),
                predicate.values,
            );
        case "notIn":
            return !intersects(
                context.valuesAt(predicate.field, instancePath),
                predicate.values,
            );
        case "inField":
            return intersects(
                context.valuesAt(predicate.field, instancePath),
                context.allValues(predicate.other),
            );
        case "notInField":
            return !intersects(
                context.valuesAt(predicate.field, instancePath),
                context.allValues(predicate.other),
            );
        case "compare": {
            const left = resolveNumericTerm(
                predicate.term,
                context,
                instancePath,
            );

            if (Number.isNaN(left)) {
                return false;
            }

            return compareNumbers(left, predicate.cmp, predicate.value);
        }
        case "compareFields": {
            const left = resolveCompareOperand(
                predicate.left,
                predicate.valueKind,
                context,
                instancePath,
            );
            const right = resolveCompareOperand(
                predicate.right,
                predicate.valueKind,
                context,
                instancePath,
            );

            if (left === null || right === null) {
                return false;
            }

            return compareNumbers(left, predicate.cmp, right);
        }
    }
}
