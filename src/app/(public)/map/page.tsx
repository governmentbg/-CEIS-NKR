import {
    buildPageMetadata,
    getRequestLocale,
    getTranslator,
    type Keyword,
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    municipalities,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import {
    statusBadgeVariants as concessionStatusBadgeVariants,
    statusKeywords as concessionStatusKeywords,
} from "@/components/common/concession-status-badge-config";
import {
    procedureBatchTimelineBadgeKeywords,
    resolveProcedureBatchTimelinePosition,
} from "@/components/common/procedure-batch-timeline";
import {
    statusBadgeVariants as procedureStatusBadgeVariants,
    statusKeywords as procedureStatusKeywords,
} from "@/components/common/procedure-status-badge-config";
import PublicPageLayout from "@/components/page/public-page-layout";
import type { PublicMapPin } from "@/components/public-map/public-map-pin";
import { PublicRegistryMap } from "@/components/public-map/public-registry-map";
import {
    type ConcessionMapPin,
    getPublishedConcessionsForMap,
} from "@/modules/concessions";
import {
    getPublishedProceduresForMap,
    type ProcedureMapPin,
} from "@/modules/procedures";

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

function objectLocationText(
    objectSettlement: string,
    objectMunicipality: string,
    locale: CultureType,
): string {
    return `${localeName(
        settlements.getById(objectSettlement),
        objectSettlement,
        locale,
    )}, ${localeName(
        municipalities.getById(objectMunicipality),
        objectMunicipality,
        locale,
    )}`;
}

function thresholdLabel(
    isAboveEuropeanThreshold: boolean | null,
    t: Translator,
    keywords: { readonly above: Keyword; readonly below: Keyword },
): string | null {
    if (isAboveEuropeanThreshold === null) {
        return null;
    }

    return t(isAboveEuropeanThreshold ? keywords.above : keywords.below);
}

function batchTimelineLabel(
    pin: ProcedureMapPin,
    t: Translator,
): string | null {
    const position = resolveProcedureBatchTimelinePosition(
        pin.batchProcedures,
        pin.id,
    );

    return position
        ? t(procedureBatchTimelineBadgeKeywords[position.kind], {
              ordinal: position.ordinal,
              total: position.total,
          })
        : null;
}

function toConcessionMapPin(
    pin: ConcessionMapPin,
    t: Translator,
    locale: CultureType,
): PublicMapPin {
    return {
        id: pin.id,
        geoLat: pin.geoLat,
        geoLng: pin.geoLng,
        title: pin.concessionName,
        locationText: pin.primarySite
            ? objectLocationText(
                  pin.primarySite.settlement,
                  pin.primarySite.municipality,
                  locale,
              )
            : null,
        publicationNumberLabel: `${t(str.concessions.detail.publicationNumber)} ${pin.publicationNumber}`,
        batchTimelineLabel: null,
        status: pin.status,
        statusLabel: t(concessionStatusKeywords[pin.status]),
        statusVariant: concessionStatusBadgeVariants[pin.status],
        isAboveEuropeanThreshold: pin.isAboveEuropeanThreshold,
        thresholdLabel: thresholdLabel(
            pin.isAboveEuropeanThreshold,
            t,
            str.concessions.myConcessions.euThreshold,
        ),
        detailsHref: `/concessions/${pin.id}`,
        detailsLabel: t(str.concessions.map.detailsLinkLabel),
    };
}

function toProcedureMapPin(
    pin: ProcedureMapPin,
    t: Translator,
    locale: CultureType,
): PublicMapPin {
    return {
        id: pin.id,
        geoLat: pin.geoLat,
        geoLng: pin.geoLng,
        title: pin.concessionName,
        locationText: objectLocationText(
            pin.objectSettlement,
            pin.objectMunicipality,
            locale,
        ),
        publicationNumberLabel: `${t(str.procedures.myProcedures.publicationNumber)} ${pin.publicationNumber}`,
        batchTimelineLabel: batchTimelineLabel(pin, t),
        status: pin.status,
        statusLabel: t(procedureStatusKeywords[pin.status]),
        statusVariant: procedureStatusBadgeVariants[pin.status],
        isAboveEuropeanThreshold: pin.isAboveEuropeanThreshold,
        thresholdLabel: thresholdLabel(
            pin.isAboveEuropeanThreshold,
            t,
            str.procedures.myProcedures.euThreshold,
        ),
        detailsHref: `/procedures/${pin.id}`,
        detailsLabel: t(str.procedures.map.detailsLinkLabel),
    };
}

export function generateMetadata() {
    return buildPageMetadata(str.core.nav.map);
}

export default async function MapPage() {
    const [t, locale, concessionPins, procedurePins] = await Promise.all([
        getTranslator(),
        getRequestLocale(),
        getPublishedConcessionsForMap(),
        getPublishedProceduresForMap(),
    ]);

    return (
        <PublicPageLayout titleKeyword={str.core.nav.map}>
            <PublicRegistryMap
                concessionPins={concessionPins.map((pin) =>
                    toConcessionMapPin(pin, t, locale),
                )}
                procedurePins={procedurePins.map((pin) =>
                    toProcedureMapPin(pin, t, locale),
                )}
            />
        </PublicPageLayout>
    );
}
