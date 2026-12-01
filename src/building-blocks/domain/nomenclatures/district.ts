import districtsData from "./data/districts.json";

export interface District {
    readonly id: string;
    readonly name: string;
    readonly nameEn: string;
}

const all: readonly District[] = districtsData;
const byId = new Map(all.map((district) => [district.id, district]));

export const districts = {
    all,
    getById: (id: string): District | undefined => byId.get(id),
    has: (id: string): boolean => byId.has(id),
} as const;
