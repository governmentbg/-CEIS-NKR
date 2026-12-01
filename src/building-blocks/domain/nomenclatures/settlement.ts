import settlementsData from "./data/settlements.json";

export interface Settlement {
    readonly id: string;
    readonly name: string;
    readonly nameEn: string;
    readonly municipalityId: string;
}

// The data file also carries the source `ekatte` code, which anchors the baked
// uuids during regeneration. It is not part of the Settlement domain model.
const all: readonly Settlement[] = settlementsData;
const byId = new Map(all.map((settlement) => [settlement.id, settlement]));

const byMunicipalityId = new Map<string, Settlement[]>();
for (const settlement of all) {
    const group = byMunicipalityId.get(settlement.municipalityId);
    if (group) {
        group.push(settlement);
    } else {
        byMunicipalityId.set(settlement.municipalityId, [settlement]);
    }
}

export const settlements = {
    all,
    getById: (id: string): Settlement | undefined => byId.get(id),
    has: (id: string): boolean => byId.has(id),
    getByMunicipalityId: (municipalityId: string): readonly Settlement[] =>
        byMunicipalityId.get(municipalityId) ?? [],
    isInMunicipality: (settlementId: string, municipalityId: string): boolean =>
        byId.get(settlementId)?.municipalityId === municipalityId,
} as const;
