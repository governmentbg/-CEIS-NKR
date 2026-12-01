"use client";

import { useEffect, useMemo, useState } from "react";

import { str } from "@/building-blocks/application/localization-client";
import type {
    ResultError,
    ValidationIssue,
} from "@/building-blocks/domain/result";
import { failureKind } from "@/building-blocks/domain/result";
import {
    answerKey as buildAnswerKey,
    isValidAnswerKey,
    type PublicationFormAnswerKey,
    type PublicationFormAnswers,
    type PublicationFormFieldType,
    type PublicationFormSchema,
    parseAnswerKey,
} from "@/building-blocks/publication-forms-shared/domain";

const DEFAULT_DEBOUNCE_MS = 500;

function firstValue(value: string | readonly string[]): string {
    return Array.isArray(value) ? (value[0] ?? "") : (value as string);
}

// Constraint patterns are authored for the eForms provider (the authoritative
// validator on submit); compiling one that turns out to be malformed must never
// break the editor, so an uncompilable pattern is treated as "no client check".
function compilePattern(pattern: string): RegExp | null {
    try {
        return new RegExp(`^(?:${pattern})$`);
    } catch {
        return null;
    }
}

// The SDK `pattern` matches the eForms wire value, not the stored answer. For
// most field types the two are identical, but a `date` is stored as a bare
// `YYYY-MM-DD` and only gains its required timezone offset at serialization, so
// testing the stored value against the pattern would always fail. Client-side
// pattern checks are therefore limited to the free-text types whose stored
// value is exactly what the pattern targets; other types are validated by the
// eForms provider on submit, and pickers already constrain their input.
const patternValidatedFieldTypes: ReadonlySet<PublicationFormFieldType> =
    new Set(["text", "textarea", "url"]);

function collectPatternIssues(
    schema: PublicationFormSchema,
    answers: PublicationFormAnswers,
): ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    for (const key of Object.keys(answers.values)) {
        if (!isValidAnswerKey(key)) {
            continue;
        }

        const answerKey = key as PublicationFormAnswerKey;
        const { nodeId } = parseAnswerKey(answerKey);
        const node = schema.nodes[nodeId];
        const pattern = node?.constraints?.pattern;

        if (!pattern || !patternValidatedFieldTypes.has(node.fieldType)) {
            continue;
        }

        const value = firstValue(answers.values[answerKey]);

        if (value === "") {
            continue;
        }

        const compiled = compilePattern(pattern);

        if (compiled && !compiled.test(value)) {
            issues.push({
                path: [answerKey],
                messageKeyword:
                    node.fieldType === "url"
                        ? str.core.validation.invalidUrl
                        : str.core.validation.invalidValue,
            });
        }
    }

    return issues;
}

// A measure's `unitCode` is XSD-mandatory wherever the measure carries a value,
// and unlike the other UBL attributes it has no derivable default — a duration
// of "6" is meaningless without days-vs-months. The unit lives in a companion
// answer key that is not a node of its own, so the generic required check never
// reaches it; it is enforced here against the owning measure instead. The issue
// is reported on the measure, which is where the unit selector renders.
function collectMissingUnitIssues(
    schema: PublicationFormSchema,
    answers: PublicationFormAnswers,
): ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    for (const key of Object.keys(answers.values)) {
        if (!isValidAnswerKey(key)) {
            continue;
        }

        const answerKey = key as PublicationFormAnswerKey;
        const { nodeId, instancePath } = parseAnswerKey(answerKey);
        const unit = schema.nodes[nodeId]?.unit;

        if (!unit || firstValue(answers.values[answerKey]) === "") {
            continue;
        }

        const unitAnswer =
            answers.values[buildAnswerKey(unit.nodeId, instancePath)];

        if (unitAnswer === undefined || firstValue(unitAnswer) === "") {
            issues.push({
                path: [answerKey],
                messageKeyword: str.core.validation.required,
            });
        }
    }

    return issues;
}

// Merges provider (server) validation issues with the client-side pattern
// checks into a single error object, so both render through the same
// field-error UI and page-badge counts. A field the server already flagged is
// not duplicated by a client issue.
export function mergePatternValidation(
    schema: PublicationFormSchema,
    answers: PublicationFormAnswers,
    serverError: ResultError | null | undefined,
): ResultError | null {
    const clientIssues = [
        ...collectPatternIssues(schema, answers),
        ...collectMissingUnitIssues(schema, answers),
    ];

    if (clientIssues.length === 0) {
        return serverError ?? null;
    }

    const serverIssues = serverError?.issues ?? [];
    const serverPaths = new Set(
        serverIssues.map((issue) => String(issue.path[0])),
    );
    const freshClientIssues = clientIssues.filter(
        (issue) => !serverPaths.has(String(issue.path[0])),
    );

    return {
        kind: serverError?.kind ?? failureKind.validation,
        messageKeyword:
            serverError?.messageKeyword ?? str.core.validation.invalid,
        issues: [...serverIssues, ...freshClientIssues],
        ...(serverError?.resource ? { resource: serverError.resource } : {}),
    };
}

// Debounces answer changes so a field is not flagged while the author is still
// typing, then merges the resulting client pattern issues with the server error.
export function useClientValidation(
    schema: PublicationFormSchema,
    answers: PublicationFormAnswers,
    serverError: ResultError | null | undefined,
    debounceMs: number = DEFAULT_DEBOUNCE_MS,
): ResultError | null {
    const [debouncedAnswers, setDebouncedAnswers] = useState(answers);

    useEffect(() => {
        const handle = setTimeout(() => {
            setDebouncedAnswers(answers);
        }, debounceMs);

        return () => clearTimeout(handle);
    }, [answers, debounceMs]);

    return useMemo(
        () => mergePatternValidation(schema, debouncedAnswers, serverError),
        [schema, debouncedAnswers, serverError],
    );
}
