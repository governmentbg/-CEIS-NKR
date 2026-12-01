import { compareOrdinal } from "../../domain/compare-ordinal";
import {
    type PublicationFormAnswers,
    parseAnswerKey,
} from "./publication-form-answers";
import type {
    PublicationFormOption,
    PublicationFormReferenceSource,
} from "./publication-form-schema";

// The fallback for a row with no stored identifier: the scheme plus a 1-based,
// 4-digit sequence read off the row's index. Only forms created before
// identifiers were materialized reach this, and the UBL serializer falls back
// the same way, so the id it writes still matches the option offered here.
export function deriveInstanceIdentifier(
    scheme: string,
    instancePath: string,
): string {
    const lastSegment = instancePath.slice(instancePath.lastIndexOf(".") + 1);
    const index = Number.parseInt(lastSegment, 10);
    const sequence = Number.isNaN(index) ? 1 : index + 1;

    return `${scheme}-${String(sequence).padStart(4, "0")}`;
}

function hasValue(value: string | string[] | undefined): boolean {
    if (Array.isArray(value)) {
        return value.length > 0;
    }

    return typeof value === "string" && value.trim().length > 0;
}

// Builds the dropdown options for a reference field (e.g. "Buyer Technical
// Identifier Reference") from the entities the author has entered in the form.
// An instance is offered once it has any identifier or caption value.
export function buildReferenceOptions(
    sources: readonly PublicationFormReferenceSource[],
    answers: PublicationFormAnswers,
): PublicationFormOption[] {
    const options: PublicationFormOption[] = [];
    const seenValues = new Set<string>();

    for (const source of sources) {
        const instancePaths = new Set<string>();

        for (const [key, value] of Object.entries(answers.values)) {
            if (!hasValue(value)) {
                continue;
            }

            const { nodeId, instancePath } = parseAnswerKey(
                key as `${string}#${string}`,
            );

            if (
                nodeId === source.identifierNodeId ||
                (source.labelNodeId != null && nodeId === source.labelNodeId)
            ) {
                instancePaths.add(instancePath);
            }
        }

        for (const instancePath of [...instancePaths].sort(compareOrdinal)) {
            // The row's own stored identifier decides what a reference to it
            // says. Deriving here instead would offer an option the serializer
            // does not write once a sibling row has been removed.
            const storedIdentifier =
                answers.values[`${source.identifierNodeId}#${instancePath}`];
            const value =
                typeof storedIdentifier === "string" &&
                storedIdentifier.trim().length > 0
                    ? storedIdentifier.trim()
                    : deriveInstanceIdentifier(source.scheme, instancePath);

            if (seenValues.has(value)) {
                continue;
            }
            seenValues.add(value);

            const labelValue = source.labelNodeId
                ? answers.values[`${source.labelNodeId}#${instancePath}`]
                : undefined;
            // Author-entered captions are user data, identical in every locale.
            const caption =
                typeof labelValue === "string" && labelValue.trim().length > 0
                    ? labelValue
                    : value;

            options.push({ value, label: { en: caption, bg: caption } });
        }
    }

    return options;
}
