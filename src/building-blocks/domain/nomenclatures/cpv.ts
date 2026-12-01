import cpvData from "./data/cpv.json";
import { buildNomenclatureHierarchy } from "./hierarchy";

export interface Cpv {
    readonly id: string;
    readonly name: string;
    readonly nameEn: string;
}

// The source file uses `{ value, bg, en }`; map it to the shared nomenclature
// shape (`id`/`name`/`nameEn`) so consumers match the other nomenclatures.
const all: readonly Cpv[] = cpvData.map((item) => ({
    id: item.value,
    name: item.bg,
    nameEn: item.en,
}));
const byId = new Map(all.map((cpv) => [cpv.id, cpv]));

const divisionSignificantDigits = 2;

// A CPV code encodes its own hierarchy: the division is the first two digits and
// every further level adds one significant digit (03000000 → 03100000 →
// 03110000 → …). The structural parent is therefore the code with its last
// non-zero digit zeroed.
function toStructuralParentId(id: string): string | null {
    let lastSignificantIndex = id.length - 1;
    while (lastSignificantIndex >= 0 && id[lastSignificantIndex] === "0") {
        lastSignificantIndex -= 1;
    }

    if (lastSignificantIndex < divisionSignificantDigits) {
        return null;
    }

    return `${id.slice(0, lastSignificantIndex)}${"0".repeat(id.length - lastSignificantIndex)}`;
}

export const cpvCodes = {
    all,
    getById: (id: string): Cpv | undefined => byId.get(id),
    has: (id: string): boolean => byId.has(id),
    ...buildNomenclatureHierarchy(all, toStructuralParentId),
} as const;
