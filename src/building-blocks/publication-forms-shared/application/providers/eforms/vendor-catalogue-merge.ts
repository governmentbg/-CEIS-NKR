import { compareOrdinal } from "../../../../domain/compare-ordinal";

// Maintenance-time helper for `vendor-sdk-assets.ts`: plans how a language
// catalogue absorbs the generated publication-form keywords without ever
// touching a manually maintained translation.

export interface CatalogueMergePlan {
    readonly next: Record<string, string>;
    readonly addedKeys: readonly string[];
    readonly prunedKeys: readonly string[];
}

// Existing entries keep their exact value and order — regeneration must never
// overwrite a translation an editor has updated. Only keys under
// `managedPrefix` are owned by the generator: stale ones (absent from
// `expectedEntries`) are pruned so `languages:validate` keeps exact parity,
// and missing expected keys are appended sorted with their seed value.
export function planCatalogueMerge(
    catalogue: Readonly<Record<string, string>>,
    expectedEntries: ReadonlyMap<string, string>,
    managedPrefix: string,
): CatalogueMergePlan {
    const next: Record<string, string> = {};
    const prunedKeys: string[] = [];

    for (const [key, value] of Object.entries(catalogue)) {
        if (key.startsWith(managedPrefix) && !expectedEntries.has(key)) {
            prunedKeys.push(key);
            continue;
        }

        next[key] = value;
    }

    const addedKeys = [...expectedEntries.keys()]
        .filter((key) => !(key in next))
        .sort(compareOrdinal);

    for (const key of addedKeys) {
        next[key] = expectedEntries.get(key) as string;
    }

    return { next, addedKeys, prunedKeys };
}
