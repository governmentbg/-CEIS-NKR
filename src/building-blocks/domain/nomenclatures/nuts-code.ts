import nutsCodesData from "./data/nuts-codes.json";
import { buildNomenclatureHierarchy } from "./hierarchy";

export interface NutsCode {
    readonly id: string;
    readonly name: string;
    readonly nameEn: string;
}

const all: readonly NutsCode[] = nutsCodesData;
const byId = new Map(all.map((nutsCode) => [nutsCode.id, nutsCode]));

// A NUTS id is the two-letter country followed by one digit per level, so a
// level-3 code is exactly five characters (e.g. BG341) and the parent of any
// region is the id without its last digit (BG341 → BG34 → BG3 → BG).
const countryCodeLength = 2;
const level3Pattern = /^[A-Z]{2}\d{3}$/;

function toStructuralParentId(id: string): string | null {
    return id.length > countryCodeLength ? id.slice(0, -1) : null;
}

export const nutsCodes = {
    all,
    getById: (id: string): NutsCode | undefined => byId.get(id),
    has: (id: string): boolean => byId.has(id),
    isLevel3: (id: string): boolean => level3Pattern.test(id),
    ...buildNomenclatureHierarchy(all, toStructuralParentId),
} as const;
