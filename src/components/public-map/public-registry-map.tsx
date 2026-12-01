"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { statusKeywords as concessionStatusKeywords } from "@/components/common/concession-status-badge-config";
import { useTabQueryParam } from "@/components/common/nkr-tab-strip";
import { statusKeywords as procedureStatusKeywords } from "@/components/common/procedure-status-badge-config";
import { PublicMapFilterBar } from "./public-map-filter-bar";
import {
    filterPublicMapPins,
    parsePublicMapStatusFilter,
    parsePublicMapThresholdFilter,
    publicMapThresholdFilterValue,
    serializePublicMapStatusFilter,
    toPublicMapStatusOptions,
} from "./public-map-filters";
import { PublicMapLoader } from "./public-map-loader";
import type { PublicMapPin } from "./public-map-pin";
import {
    PublicMapViewToggle,
    type PublicMapViewToggleOption,
} from "./public-map-view-toggle";

const mapView = {
    concessions: "concessions",
    procedures: "procedures",
} as const;

type MapView = (typeof mapView)[keyof typeof mapView];

const mapViewOptions: readonly [
    PublicMapViewToggleOption<MapView>,
    PublicMapViewToggleOption<MapView>,
] = [
    { id: mapView.concessions, label: str.core.nav.concessions },
    { id: mapView.procedures, label: str.core.nav.procedures },
];

const viewParam = "view";
const statusParam = "status";
const textParam = "text";
const thresholdParam = "threshold";
const anyThresholdValue = "";

type PublicRegistryMapProps = {
    readonly concessionPins: readonly PublicMapPin[];
    readonly procedurePins: readonly PublicMapPin[];
};

export function PublicRegistryMap({
    concessionPins,
    procedurePins,
}: PublicRegistryMapProps) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const t = useTranslator();

    const { activeTabId: activeViewId } = useTabQueryParam<MapView>({
        tabIds: [mapView.concessions, mapView.procedures],
        defaultTabId: mapView.concessions,
        queryParam: viewParam,
    });

    const selectedStatuses = parsePublicMapStatusFilter(
        searchParams.get(statusParam),
    );
    const threshold = parsePublicMapThresholdFilter(
        searchParams.get(thresholdParam),
    );
    const textValue = searchParams.get(textParam) ?? "";

    function navigate(patch: (params: URLSearchParams) => void) {
        const params = new URLSearchParams(searchParams.toString());
        patch(params);
        const query = params.toString();
        router.replace(query ? `?${query}` : pathname, { scroll: false });
    }

    function selectView(nextView: MapView) {
        navigate((params) => {
            params.set(viewParam, nextView);
            params.delete(statusParam);
            params.delete(thresholdParam);
        });
    }

    function changeStatuses(nextStatuses: readonly string[]) {
        navigate((params) => {
            const serialized = serializePublicMapStatusFilter(nextStatuses);
            if (serialized) {
                params.set(statusParam, serialized);
            } else {
                params.delete(statusParam);
            }
        });
    }

    function changeThreshold(nextValue: string) {
        navigate((params) => {
            if (
                nextValue === publicMapThresholdFilterValue.above ||
                nextValue === publicMapThresholdFilterValue.below
            ) {
                params.set(thresholdParam, nextValue);
            } else {
                params.delete(thresholdParam);
            }
        });
    }

    function clearFilters() {
        navigate((params) => {
            params.delete(statusParam);
            params.delete(textParam);
            params.delete(thresholdParam);
        });
    }

    const isConcessionsView = activeViewId === mapView.concessions;
    const activePins = isConcessionsView ? concessionPins : procedurePins;
    const euThresholdKeywords = isConcessionsView
        ? str.concessions.myConcessions.euThreshold
        : str.procedures.myProcedures.euThreshold;

    const statusOptions = useMemo(
        () =>
            isConcessionsView
                ? toPublicMapStatusOptions(
                      concessionPins,
                      concessionStatusKeywords,
                      t,
                  )
                : toPublicMapStatusOptions(
                      procedurePins,
                      procedureStatusKeywords,
                      t,
                  ),
        [isConcessionsView, concessionPins, procedurePins, t],
    );

    const thresholdOptions = useMemo(
        () => [
            {
                value: anyThresholdValue,
                label: t(str.core.map.filters.thresholdAll),
            },
            {
                value: publicMapThresholdFilterValue.above,
                label: t(euThresholdKeywords.above),
            },
            {
                value: publicMapThresholdFilterValue.below,
                label: t(euThresholdKeywords.below),
            },
        ],
        [t, euThresholdKeywords],
    );

    const filteredPins = useMemo(
        () =>
            filterPublicMapPins({
                pins: activePins,
                statuses: selectedStatuses,
                threshold,
                text: textValue,
            }),
        [activePins, selectedStatuses, threshold, textValue],
    );

    // Status and threshold options are specific to the active view and reset
    // on switch, so only the shared text filter carries over to the inactive
    // view's count.
    const inactiveViewCount = useMemo(
        () =>
            filterPublicMapPins({
                pins: isConcessionsView ? procedurePins : concessionPins,
                statuses: [],
                threshold: null,
                text: textValue,
            }).length,
        [isConcessionsView, procedurePins, concessionPins, textValue],
    );

    const concessionsCount = isConcessionsView
        ? filteredPins.length
        : inactiveViewCount;
    const proceduresCount = isConcessionsView
        ? inactiveViewCount
        : filteredPins.length;

    const mapViewOptionsWithCounts: readonly [
        PublicMapViewToggleOption<MapView>,
        PublicMapViewToggleOption<MapView>,
    ] = [
        { ...mapViewOptions[0], count: concessionsCount },
        { ...mapViewOptions[1], count: proceduresCount },
    ];

    const hasActiveFilters =
        selectedStatuses.length > 0 || threshold !== null || textValue !== "";

    return (
        <div className="grid gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <PublicMapFilterBar
                    hasActiveFilters={hasActiveFilters}
                    onClearFilters={clearFilters}
                    onStatusesChange={changeStatuses}
                    onThresholdChange={changeThreshold}
                    selectedStatuses={selectedStatuses}
                    statusOptions={statusOptions}
                    textDefaultValue={textValue}
                    threshold={threshold ?? anyThresholdValue}
                    thresholdOptions={thresholdOptions}
                />
                <PublicMapViewToggle
                    activeOptionId={activeViewId}
                    ariaLabel={str.core.map.viewToggleLabel}
                    onSelectAction={selectView}
                    options={mapViewOptionsWithCounts}
                />
            </div>
            <PublicMapLoader pins={filteredPins} />
        </div>
    );
}
