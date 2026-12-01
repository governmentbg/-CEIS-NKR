import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    municipalities,
    settlements,
} from "@/building-blocks/domain/nomenclatures";

function localeName(
    item: { readonly name: string; readonly nameEn: string } | undefined,
    fallbackId: string,
    locale: CultureType,
): string {
    if (!item) {
        return fallbackId;
    }

    return locale === "en" ? item.nameEn : item.name;
}

// The places of performance store nomenclature ids; the register card and the
// public registry file are the places they are read as text, so they are
// resolved here rather than widening either read model.
export function objectLocationText(
    places: readonly {
        readonly settlement: string;
        readonly municipality: string;
    }[],
    locale: CultureType,
): string | null {
    if (places.length === 0) {
        return null;
    }

    return places
        .map((place) =>
            [
                localeName(
                    settlements.getById(place.settlement),
                    place.settlement,
                    locale,
                ),
                localeName(
                    municipalities.getById(place.municipality),
                    place.municipality,
                    locale,
                ),
            ].join(", "),
        )
        .join("; ");
}
