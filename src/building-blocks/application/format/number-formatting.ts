import type { CultureType } from "../../domain/culture-type";

// Coordinates are stored at 6-decimal (~11cm) precision; rounding before
// formatting keeps a value like 42.1234561 (a float artifact of prior
// rounding) from displaying a 7th digit it does not meaningfully carry.
export function formatCoordinate(value: number, locale: CultureType): string {
    return formatDecimal(Math.round(value * 1_000_000) / 1_000_000, locale);
}

export function formatDecimal(
    value: number | null,
    locale: CultureType,
    options?: {
        readonly minimumFractionDigits?: number;
        readonly maximumFractionDigits?: number;
        readonly useGrouping?: boolean;
    },
): string {
    if (value === null) {
        return "";
    }

    return new Intl.NumberFormat(locale, {
        // Intl's own default (3) would truncate a value like a GPS
        // coordinate that carries more fraction digits than that; 20 is the
        // highest maximumFractionDigits Intl accepts, so nothing is lost
        // unless a caller asks for fewer digits explicitly.
        maximumFractionDigits: 20,
        useGrouping: false,
        ...options,
    }).format(value);
}

// Amounts are stored with two decimals: a whole amount reads as a whole number
// rather than a trailing ",00", while cents always show both digits.
export function formatAmount(value: number, locale: CultureType): string {
    return formatDecimal(value, locale, {
        useGrouping: true,
        ...(Number.isInteger(value)
            ? { maximumFractionDigits: 0 }
            : { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    });
}

// A decimal string this app ever produces itself has at most one "." or ","
// (the keydown filter that guards typed input blocks a second one). More than
// one means pasted, thousands-grouped text ("1,250,000.50") that this parser
// cannot reliably disambiguate from a locale that groups differently, so it
// is rejected rather than silently parsed as the wrong magnitude. Whitespace
// never carries meaning in a decimal, so space-grouped text ("4 947 771,50",
// including the no-break spaces Intl and spreadsheets emit) is accepted.
//
// The remaining text is checked against this grammar rather than handed to
// Number() directly: Number() also accepts hexadecimal ("0x10"), exponential
// ("1e3"), and "Infinity"/"NaN" literals, none of which are a decimal a user
// could have typed or pasted as a plain amount or coordinate.
const decimalGrammarPattern = /^-?(\d+(\.\d*)?|\.\d+)$/;

// Splits an already-grammar-validated decimal string into its sign and digit
// groups, e.g. "-1.50" -> ["-", "1", "50"] and ".5" -> ["", "", "5"].
const decimalComponentsPattern = /^(-)?(\d*)(?:\.(\d*))?$/;

// Recognises the canonical form `Number.prototype.toString()` produces for a
// finite value: a mandatory integer part, an optional fractional part, and —
// once a value is too large or small for fixed notation — a base-10 exponent
// (always signed, e.g. "1e+21", "1.5e-7"). "Infinity"/"-Infinity" never match.
const canonicalNumberPattern = /^(-)?(\d+)(?:\.(\d+))?(?:e([+-]\d+))?$/i;

// The exact value `sign * digits / 10^scale`, kept as a BigInt numerator over
// a non-negative power-of-ten scale so two decimal strings can be compared
// without ever going through floating-point arithmetic.
function toScaledInteger(
    negative: boolean,
    intDigits: string,
    fracDigits: string,
    exponent: number,
): { readonly numerator: bigint; readonly scale: number } {
    let numerator = BigInt(`${intDigits}${fracDigits}`);
    let scale = fracDigits.length - exponent;

    if (scale < 0) {
        numerator *= 10n ** BigInt(-scale);
        scale = 0;
    }

    return { numerator: negative ? -numerator : numerator, scale };
}

// `Number(normalized)` silently rounds a value once it exceeds the ~15-17
// significant digits a double can carry (e.g. "9007199254740993.01" becomes
// 9007199254740994), and turns an overlong digit string into `Infinity`.
// Comparing the exact decimal value typed against the exact decimal value the
// parsed double actually reports back — both as BigInt fractions, never as
// floats — catches both instead of trusting the grammar check alone.
function isLosslessConversion(normalized: string, value: number): boolean {
    const [, sign, intDigits = "", fracDigits = ""] =
        decimalComponentsPattern.exec(normalized) ?? [];
    const original = toScaledInteger(sign === "-", intDigits, fracDigits, 0);
    const parsed = parseCanonicalNumber(value.toString());

    if (!parsed) {
        return false;
    }

    return (
        original.numerator * 10n ** BigInt(parsed.scale) ===
        parsed.numerator * 10n ** BigInt(original.scale)
    );
}

function parseCanonicalNumber(
    text: string,
): { readonly numerator: bigint; readonly scale: number } | null {
    const match = canonicalNumberPattern.exec(text);
    if (!match) {
        return null;
    }

    const [, sign, intDigits, fracDigits = "", exponent] = match;
    return toScaledInteger(
        sign === "-",
        intDigits,
        fracDigits,
        exponent ? Number(exponent) : 0,
    );
}

export function parseDecimalInput(raw: string): number | null {
    const compact = raw.replaceAll(/\s/g, "");
    const separatorCount = (compact.match(/[.,]/g) ?? []).length;

    if (separatorCount > 1) {
        return null;
    }

    const normalized = compact.replace(",", ".");

    if (!decimalGrammarPattern.test(normalized)) {
        return null;
    }

    const value = Number(normalized);

    return isLosslessConversion(normalized, value) ? value : null;
}
