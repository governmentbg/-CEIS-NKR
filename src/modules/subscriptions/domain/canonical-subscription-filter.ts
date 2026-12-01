import { compareOrdinal } from "@/building-blocks/domain/compare-ordinal";

export function normalizeText(value: string | undefined): string | null {
    const trimmed = value?.trim() ?? "";
    return trimmed.length > 0 ? trimmed : null;
}

export function normalizeTextArray(
    values: readonly string[] | undefined,
): readonly string[] {
    if (!values || values.length === 0) {
        return [];
    }

    return [
        ...new Set(
            values
                .map((value) => value.trim())
                .filter((value) => value.length > 0),
        ),
    ].sort(compareOrdinal);
}

// Every canonical filter shape is built with a fixed key order, so
// JSON.stringify always serializes semantically-identical filters to the same
// string regardless of the original input's key or array order.
export function toCanonicalFilterKey(filter: object): string {
    return JSON.stringify(filter);
}
