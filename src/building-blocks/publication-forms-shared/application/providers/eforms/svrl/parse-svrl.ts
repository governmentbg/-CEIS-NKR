import "server-only";

import { XMLParser } from "fast-xml-parser";

// One failed Schematron assertion lifted from an SVRL report. Attribute names are
// taken from the SVRL `svrl:failed-assert` element; `message` is its `svrl:text`.
export interface SvrlAssertion {
    readonly location?: string;
    readonly test?: string;
    readonly role?: string;
    readonly flag?: string;
    readonly ruleId?: string;
    readonly message: string;
}

export interface SvrlParseResult {
    // Whether the payload was recognisably an SVRL report. A non-report response
    // (e.g. an error page or an unparseable body) is reported by the caller as a
    // validation-service failure rather than silently treated as "no issues".
    readonly isReport: boolean;
    readonly assertions: readonly SvrlAssertion[];
}

const attributePrefix = "@_";

const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: attributePrefix,
    // Strip the `svrl:` prefixes so element access is prefix-independent; the
    // namespaced values inside the `location` attribute are untouched (that is a
    // string value, not a parsed element name).
    removeNSPrefix: true,
    parseAttributeValue: false,
    trimValues: true,
});

export function parseSvrl(svrl: string): SvrlParseResult {
    let parsed: unknown;

    try {
        parsed = parser.parse(svrl);
    } catch {
        return { isReport: false, assertions: [] };
    }

    if (!containsKey(parsed, "schematron-output")) {
        return { isReport: false, assertions: [] };
    }

    const assertions: SvrlAssertion[] = [];
    collectFailedAsserts(parsed, assertions);

    return { isReport: true, assertions };
}

function collectFailedAsserts(
    value: unknown,
    accumulator: SvrlAssertion[],
): void {
    if (Array.isArray(value)) {
        for (const item of value) {
            collectFailedAsserts(item, accumulator);
        }

        return;
    }

    if (!isRecord(value)) {
        return;
    }

    for (const [key, child] of Object.entries(value)) {
        if (key === "failed-assert") {
            for (const node of toArray(child)) {
                if (isRecord(node)) {
                    accumulator.push(toAssertion(node));
                }
            }

            continue;
        }

        collectFailedAsserts(child, accumulator);
    }
}

function toAssertion(node: Record<string, unknown>): SvrlAssertion {
    return {
        location: attribute(node, "location"),
        test: attribute(node, "test"),
        role: attribute(node, "role"),
        flag: attribute(node, "flag"),
        ruleId: attribute(node, "id"),
        message: extractText(node.text),
    };
}

function attribute(
    node: Record<string, unknown>,
    name: string,
): string | undefined {
    const value = node[`${attributePrefix}${name}`];

    return typeof value === "string" ? value : undefined;
}

function extractText(value: unknown): string {
    if (typeof value === "string") {
        return value;
    }

    if (typeof value === "number") {
        return String(value);
    }

    if (Array.isArray(value)) {
        return value.map(extractText).filter(Boolean).join(" ");
    }

    if (isRecord(value)) {
        const text = value["#text"];

        return typeof text === "string" ? text : "";
    }

    return "";
}

function containsKey(value: unknown, key: string): boolean {
    if (Array.isArray(value)) {
        return value.some((item) => containsKey(item, key));
    }

    if (!isRecord(value)) {
        return false;
    }

    if (key in value) {
        return true;
    }

    return Object.values(value).some((child) => containsKey(child, key));
}

function toArray(value: unknown): unknown[] {
    return Array.isArray(value) ? value : [value];
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}
