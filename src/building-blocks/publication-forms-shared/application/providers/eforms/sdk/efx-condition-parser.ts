// Maintenance-time only (imported by `vendor-sdk-assets.ts`, run via
// `pnpm sdk:vendor`). NOT application code — it turns an eForms EFX `forbidden`
// condition into the serializable `VisibilityPredicate` the runtime evaluator
// consumes, so no EFX text or parser ships to the app.
//
// It supports the EFX subset that actually appears in the vendored notice's
// field conditions: boolean `and`/`or`/`not(...)`, `== != < > <= >=`,
// `in`/`not in` (literal list or another field), `is [not] present`,
// `count(...)`, quoted-string / bareword-code / integer literals, and
// `TRUE`/`FALSE` (normalized to the codelist's `'true'`/`'false'`). Anything
// outside that subset throws so the vendoring step surfaces it rather than
// silently mis-gating a field.

import type {
    VisibilityComparator,
    VisibilityFieldRef,
    VisibilityNumericTerm,
    VisibilityPredicate,
} from "../../../../domain/publication-form-visibility";

type TokenType =
    | "field"
    | "string"
    | "number"
    | "bool"
    | "and"
    | "or"
    | "not"
    | "in"
    | "is"
    | "present"
    | "count"
    | "op"
    | "("
    | ")"
    | ",";

interface Token {
    readonly type: TokenType;
    readonly text: string;
}

const keywords: Record<string, TokenType> = {
    and: "and",
    or: "or",
    not: "not",
    in: "in",
    is: "is",
    present: "present",
    count: "count",
};

const comparators: readonly VisibilityComparator[] = [
    "<=",
    ">=",
    "==",
    "!=",
    "<",
    ">",
];

const isIdentifierStart = (char: string): boolean => /[A-Za-z/]/.test(char);
const isIdentifierPart = (char: string): boolean => /[A-Za-z0-9-]/.test(char);

// Field ids embed parenthesised segments (e.g. `BT-01(c)-Procedure`,
// `BT-131(d)-Lot`), so `(x)` is consumed as part of the identifier only when it
// is a short alphanumeric group followed by more identifier characters. A `(`
// that opens a grouping/`count(...)` never matches this and ends the token.
const embeddedGroup = /^\([A-Za-z0-9]+\)/;

function readIdentifier(input: string, start: number): number {
    let index = start;

    if (input[index] === "/") {
        index += 1;
    }

    while (index < input.length) {
        if (isIdentifierPart(input[index])) {
            index += 1;
            continue;
        }

        if (input[index] === "(") {
            const match = embeddedGroup.exec(input.slice(index));
            const afterGroup = match
                ? input[index + match[0].length]
                : undefined;

            if (
                match &&
                afterGroup !== undefined &&
                isIdentifierPart(afterGroup)
            ) {
                index += match[0].length;
                continue;
            }
        }

        break;
    }

    return index;
}

function tokenize(input: string): Token[] {
    const tokens: Token[] = [];
    let index = 0;

    while (index < input.length) {
        const char = input[index];

        if (/\s/.test(char)) {
            index += 1;
            continue;
        }

        if (char === "(" || char === ")" || char === ",") {
            tokens.push({ type: char, text: char });
            index += 1;
            continue;
        }

        if (char === "'") {
            const end = input.indexOf("'", index + 1);

            if (end === -1) {
                throw new Error(`Unterminated string literal in "${input}".`);
            }

            tokens.push({ type: "string", text: input.slice(index + 1, end) });
            index = end + 1;
            continue;
        }

        const comparator = comparators.find((operator) =>
            input.startsWith(operator, index),
        );
        if (comparator) {
            tokens.push({ type: "op", text: comparator });
            index += comparator.length;
            continue;
        }

        if (/[0-9]/.test(char)) {
            let end = index;
            while (end < input.length && /[0-9]/.test(input[end])) {
                end += 1;
            }
            tokens.push({ type: "number", text: input.slice(index, end) });
            index = end;
            continue;
        }

        if (isIdentifierStart(char)) {
            const end = readIdentifier(input, index);
            const text = input.slice(index, end);

            if (text === "TRUE" || text === "FALSE") {
                tokens.push({ type: "bool", text });
            } else {
                tokens.push({ type: keywords[text] ?? "field", text });
            }

            index = end;
            continue;
        }

        throw new Error(`Unexpected character "${char}" in "${input}".`);
    }

    return tokens;
}

class TokenStream {
    private position = 0;

    constructor(private readonly tokens: readonly Token[]) {}

    peek(offset = 0): Token | undefined {
        return this.tokens[this.position + offset];
    }

    next(): Token {
        const token = this.tokens[this.position];

        if (!token) {
            throw new Error("Unexpected end of condition.");
        }

        this.position += 1;

        return token;
    }

    expect(type: TokenType): Token {
        const token = this.next();

        if (token.type !== type) {
            throw new Error(`Expected "${type}" but found "${token.text}".`);
        }

        return token;
    }

    atEnd(): boolean {
        return this.position >= this.tokens.length;
    }
}

function fieldRef(text: string): VisibilityFieldRef {
    return text.startsWith("/")
        ? { id: text.slice(1), absolute: true }
        : { id: text, absolute: false };
}

function literalValue(token: Token): string {
    if (token.type === "bool") {
        return token.text === "TRUE" ? "true" : "false";
    }

    // Quoted string, bareword codelist code, or integer — the raw text is the
    // value in every case.
    return token.text;
}

function parseExpression(stream: TokenStream): VisibilityPredicate {
    return parseOr(stream);
}

function parseOr(stream: TokenStream): VisibilityPredicate {
    const operands = [parseAnd(stream)];

    while (stream.peek()?.type === "or") {
        stream.next();
        operands.push(parseAnd(stream));
    }

    return operands.length === 1 ? operands[0] : { op: "or", operands };
}

function parseAnd(stream: TokenStream): VisibilityPredicate {
    const operands = [parseUnary(stream)];

    while (stream.peek()?.type === "and") {
        stream.next();
        operands.push(parseUnary(stream));
    }

    return operands.length === 1 ? operands[0] : { op: "and", operands };
}

function parseUnary(stream: TokenStream): VisibilityPredicate {
    if (stream.peek()?.type === "not" && stream.peek(1)?.type === "(") {
        stream.next();
        stream.expect("(");
        const operand = parseExpression(stream);
        stream.expect(")");

        return { op: "not", operand };
    }

    return parsePrimary(stream);
}

function parsePrimary(stream: TokenStream): VisibilityPredicate {
    const token = stream.peek();

    if (!token) {
        throw new Error("Unexpected end of condition.");
    }

    if (token.type === "(") {
        stream.next();
        const expression = parseExpression(stream);
        stream.expect(")");

        return expression;
    }

    if (token.type === "count") {
        return parseNumericComparison(stream, parseCountTerm(stream));
    }

    if (token.type === "field") {
        return parseFieldExpression(stream);
    }

    throw new Error(`Unexpected token "${token.text}".`);
}

function parseCountTerm(stream: TokenStream): VisibilityNumericTerm {
    stream.expect("count");
    stream.expect("(");
    const field = fieldRef(stream.expect("field").text);
    stream.expect(")");

    return { fn: "count", field };
}

function parseFieldExpression(stream: TokenStream): VisibilityPredicate {
    const field = fieldRef(stream.expect("field").text);
    const next = stream.peek();

    if (next?.type === "is") {
        stream.next();
        const negated = stream.peek()?.type === "not";
        if (negated) {
            stream.next();
        }
        stream.expect("present");

        return { op: negated ? "absent" : "present", field };
    }

    if (
        next?.type === "in" ||
        (next?.type === "not" && stream.peek(1)?.type === "in")
    ) {
        const negated = next.type === "not";
        if (negated) {
            stream.next();
        }
        stream.expect("in");

        return parseMembership(stream, field, negated);
    }

    if (next?.type === "op") {
        return parseNumericComparison(stream, { fn: "value", field }, field);
    }

    throw new Error(`Unexpected token "${next?.text ?? "<end>"}" after field.`);
}

function parseMembership(
    stream: TokenStream,
    field: VisibilityFieldRef,
    negated: boolean,
): VisibilityPredicate {
    if (stream.peek()?.type === "(") {
        stream.next();
        const values: string[] = [];

        while (stream.peek()?.type !== ")") {
            values.push(literalValue(stream.next()));

            if (stream.peek()?.type === ",") {
                stream.next();
            }
        }

        stream.expect(")");

        return { op: negated ? "notIn" : "in", field, values };
    }

    const other = fieldRef(stream.expect("field").text);

    return { op: negated ? "notInField" : "inField", field, other };
}

function parseNumericComparison(
    stream: TokenStream,
    term: VisibilityNumericTerm,
    equalityField?: VisibilityFieldRef,
): VisibilityPredicate {
    const operator = stream.expect("op").text as VisibilityComparator;
    const right = stream.next();

    // `field == 'code'` / `field == TRUE` is a value equality, not arithmetic;
    // only `count(...)`/numeric fields compare against an integer.
    if ((operator === "==" || operator === "!=") && right.type !== "number") {
        if (!equalityField) {
            throw new Error("Equality comparison requires a field operand.");
        }

        return {
            op: operator === "==" ? "eq" : "ne",
            field: equalityField,
            value: literalValue(right),
        };
    }

    if (right.type !== "number") {
        throw new Error(`Expected a number after "${operator}".`);
    }

    return { op: "compare", term, cmp: operator, value: Number(right.text) };
}

// Strips the `{ND-Context} ${…}` wrapper the SDK stores conditions in and
// returns the inner expression text.
function extractExpression(condition: string): string {
    const match = condition.match(/\$\{([\s\S]*)\}\s*$/);

    return (match ? match[1] : condition).trim();
}

export function parseEfxCondition(condition: string): VisibilityPredicate {
    const stream = new TokenStream(tokenize(extractExpression(condition)));
    const predicate = parseExpression(stream);

    if (!stream.atEnd()) {
        throw new Error(`Unparsed trailing tokens in "${condition}".`);
    }

    return predicate;
}

// Builds the "visible when" predicate from a "forbidden when" condition:
// visible ⇔ not(forbidden). Collapses `not(not(x))` so a simple positive
// condition compiles to a simple positive predicate.
export function negatePredicate(
    predicate: VisibilityPredicate,
): VisibilityPredicate {
    return predicate.op === "not"
        ? predicate.operand
        : { op: "not", operand: predicate };
}
