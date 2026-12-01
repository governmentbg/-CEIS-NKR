import "server-only";

import type { PublicationFormValidationIssue } from "../../../domain/publication-form-validation";

// When a notice fails the XSD (lexical) stage, CVS answers with a JSON error
// body (HTTP 400) rather than an SVRL report. The `message` carries a prose
// prefix followed by an embedded JSON array of per-element XSD errors.
interface CvsErrorBody {
    readonly errorCode?: number;
    readonly message?: string;
    readonly timestamp?: string;
}

interface CvsXsdError {
    readonly line?: number;
    readonly column?: number;
    readonly message?: string;
}

const xsdRuleId = "XSD";

export function isCvsErrorBody(
    contentType: string | null,
    body: string,
): boolean {
    return (
        (contentType?.includes("json") ?? false) ||
        body.trimStart().startsWith("{")
    );
}

// Turns the CVS JSON error body into report-level validation issues. XSD errors
// reference element QNames and line/column positions rather than field ids, so
// they carry no node key and surface in the report summary — which is also the
// signal the serializer still needs hardening (plan phase 4).
export function parseCvsXsdErrorIssues(
    body: string,
): PublicationFormValidationIssue[] {
    let parsed: CvsErrorBody;

    try {
        parsed = JSON.parse(body) as CvsErrorBody;
    } catch {
        return [reportIssue(body)];
    }

    const message = parsed.message ?? body;
    const embedded = extractEmbeddedErrors(message);

    if (embedded.length === 0) {
        return [reportIssue(message)];
    }

    return embedded.map((error) => reportIssue(formatXsdError(error, message)));
}

function extractEmbeddedErrors(message: string): CvsXsdError[] {
    const start = message.indexOf("[");

    if (start === -1) {
        return [];
    }

    try {
        return JSON.parse(message.slice(start)) as CvsXsdError[];
    } catch {
        return [];
    }
}

function formatXsdError(error: CvsXsdError, fallback: string): string {
    const text = error.message ?? fallback;

    if (error.line === undefined) {
        return text;
    }

    const column = error.column === undefined ? "" : `, column ${error.column}`;

    return `${text} (line ${error.line}${column})`;
}

function reportIssue(rawMessage: string): PublicationFormValidationIssue {
    return {
        severity: "error",
        ruleId: xsdRuleId,
        rawMessage,
    };
}
