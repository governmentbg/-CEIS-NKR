import {
    countries,
    cpvCodes,
    districts,
    municipalities,
    nutsCodes,
    settlements,
} from "../../domain/nomenclatures";
import type {
    PublicationFormNomenclature,
    PublicationFormOption,
} from "./publication-form-schema";

interface NomenclatureEntry {
    readonly id: string;
    readonly name: string;
    readonly nameEn: string;
}

function toOptions(
    entries: readonly NomenclatureEntry[],
): readonly PublicationFormOption[] {
    return entries.map((entry) => ({
        value: entry.id,
        label: { bg: entry.name, en: entry.nameEn },
    }));
}

function toCodeOptions(
    entries: readonly NomenclatureEntry[],
): readonly PublicationFormOption[] {
    return entries.map((entry) => ({
        value: entry.id,
        label: {
            bg: `${entry.id} — ${entry.name}`,
            en: `${entry.id} — ${entry.nameEn}`,
        },
    }));
}

function selectableEntries<T extends NomenclatureEntry>(
    hierarchy: {
        readonly all: readonly T[];
        readonly hasChildren: (id: string) => boolean;
    },
    nomenclature: PublicationFormNomenclature,
): readonly T[] {
    return nomenclature.leavesOnly
        ? hierarchy.all.filter((entry) => !hierarchy.hasChildren(entry.id))
        : hierarchy.all;
}

// Resolves a nomenclature-backed field's options. Pure over the nomenclature
// reference and the cascade source's current answer, so it is testable without
// rendering. An unanswered cascade source yields the full list; one naming an
// unknown parent yields none, which is the truthful answer for a municipality
// or district that does not exist.
export function resolveNomenclatureOptions(
    nomenclature: PublicationFormNomenclature,
    cascadeValue: string = "",
): readonly PublicationFormOption[] {
    const cascadesFrom =
        nomenclature.cascadeFromNodeId !== undefined && cascadeValue !== "";

    switch (nomenclature.source) {
        case "country":
            return toOptions(countries.all);
        case "cpv":
            return toCodeOptions(selectableEntries(cpvCodes, nomenclature));
        case "nuts":
            return toCodeOptions(selectableEntries(nutsCodes, nomenclature));
        case "district":
            return toOptions(districts.all);
        case "municipality":
            return toOptions(
                cascadesFrom
                    ? municipalities.getByDistrictId(cascadeValue)
                    : municipalities.all,
            );
        case "settlement":
            return toOptions(
                cascadesFrom
                    ? settlements.getByMunicipalityId(cascadeValue)
                    : settlements.all,
            );
    }
}
