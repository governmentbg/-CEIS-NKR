import countriesData from "./data/countries.json";

export interface Country {
    readonly id: string;
    readonly name: string;
    readonly nameEn: string;
}

const all: readonly Country[] = countriesData;
const byId = new Map(all.map((country) => [country.id, country]));

export const countries = {
    all,
    getById: (id: string): Country | undefined => byId.get(id),
    has: (id: string): boolean => byId.has(id),
} as const;
