export const cultureTypes = ["bg", "en"] as const;

export type CultureType = (typeof cultureTypes)[number];

export const defaultCulture: CultureType = "bg";

const cultureTypeSet = new Set<string>(cultureTypes);

export function isCultureType(value: unknown): value is CultureType {
    return typeof value === "string" && cultureTypeSet.has(value);
}

export function toCultureType(value: unknown): CultureType {
    return isCultureType(value) ? value : defaultCulture;
}
