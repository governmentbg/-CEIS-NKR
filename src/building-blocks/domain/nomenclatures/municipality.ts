import municipalitiesData from "./data/municipalities.json";

export interface Municipality {
    readonly id: string;
    readonly name: string;
    readonly nameEn: string;
    readonly districtId: string;
}

const all: readonly Municipality[] = municipalitiesData;
const byId = new Map(
    all.map((municipality) => [municipality.id, municipality]),
);

const byDistrictId = new Map<string, Municipality[]>();
for (const municipality of all) {
    const group = byDistrictId.get(municipality.districtId);
    if (group) {
        group.push(municipality);
    } else {
        byDistrictId.set(municipality.districtId, [municipality]);
    }
}

export const municipalities = {
    all,
    getById: (id: string): Municipality | undefined => byId.get(id),
    has: (id: string): boolean => byId.has(id),
    getByDistrictId: (districtId: string): readonly Municipality[] =>
        byDistrictId.get(districtId) ?? [],
    isInDistrict: (municipalityId: string, districtId: string): boolean =>
        byId.get(municipalityId)?.districtId === districtId,
} as const;
