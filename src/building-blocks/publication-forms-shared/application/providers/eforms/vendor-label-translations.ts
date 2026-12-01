import { compareOrdinal } from "../../../../domain/compare-ordinal";

// Maintenance-time helpers for `vendor-sdk-assets.ts` (kept separate and free of
// "server-only" so they stay unit-testable, like `sdk/efx-condition-parser.ts`).

export interface LabelTranslation {
    readonly en: string;
    readonly bg: string;
}

export interface LabelTranslationEntries {
    readonly en: ReadonlyMap<string, string>;
    readonly bg: ReadonlyMap<string, string>;
}

export interface LabelContentNode {
    readonly id?: string;
    readonly contentType?: string;
    readonly description?: string;
    readonly _label?: string;
    readonly content?: readonly LabelContentNode[];
}

export interface BuiltLabelTranslations {
    readonly labels: Record<string, LabelTranslation>;
    readonly missingEn: readonly string[];
    readonly missingBg: readonly string[];
}

export function decodeEntities(text: string): string {
    return text
        .replaceAll("&lt;", "<")
        .replaceAll("&gt;", ">")
        .replaceAll("&quot;", '"')
        .replaceAll("&apos;", "'")
        .replaceAll("&amp;", "&");
}

// The SDK translation files are Java-properties XML mixing `|name|` and
// `|description|` entries; only the `|name|` entries are label sources.
export function parseLabelNameEntries(xml: string): Map<string, string> {
    const entries = new Map<string, string>();
    const entryRegex =
        /<entry key="((?:field|group)\|name\|[^"]+)">([\s\S]*?)<\/entry>/g;
    let match = entryRegex.exec(xml);

    while (match !== null) {
        entries.set(match[1], decodeEntities(match[2].trim()));
        match = entryRegex.exec(xml);
    }

    return entries;
}

// Collects one { en, bg } label per content node, looked up by the node's SDK
// translation key. Missing translations fall back (en → description → id,
// bg → en) so a future SDK tag with gaps still vendors a complete label set;
// the fallback lists let the script surface what needs manual translation.
export function buildLabelTranslations(
    content: readonly LabelContentNode[],
    entries: LabelTranslationEntries,
): BuiltLabelTranslations {
    const labels: Record<string, LabelTranslation> = {};
    const missingEn: string[] = [];
    const missingBg: string[] = [];

    const walk = (node: LabelContentNode): void => {
        if (node.id && !labels[node.id]) {
            const key = node._label ?? `${node.contentType}|name|${node.id}`;
            const en = entries.en.get(key);
            const bg = entries.bg.get(key);
            const enValue = en ?? node.description ?? node.id;

            if (en == null) {
                missingEn.push(node.id);
            }
            if (bg == null) {
                missingBg.push(node.id);
            }

            labels[node.id] = { en: enValue, bg: bg ?? enValue };
        }

        for (const child of node.content ?? []) {
            walk(child);
        }
    };

    for (const node of content) {
        walk(node);
    }

    return {
        labels: sortByKey(labels),
        missingEn,
        missingBg,
    };
}

function sortByKey(
    labels: Record<string, LabelTranslation>,
): Record<string, LabelTranslation> {
    return Object.fromEntries(
        Object.keys(labels)
            .sort(compareOrdinal)
            .map((key) => [key, labels[key]]),
    );
}
