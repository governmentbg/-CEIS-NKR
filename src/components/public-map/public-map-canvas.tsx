"use client";

import "@maptiler/sdk/dist/maptiler-sdk.css";

import type { Map as MaptilerMap, Marker } from "@maptiler/sdk";
import { useEffect, useId, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { cn } from "@/components/lib/utils";
import type { PublicMapPin } from "./public-map-pin";
import { PublicMapPopupContent } from "./public-map-popup-content";

const BULGARIA_CENTER: [number, number] = [25.4858, 42.7339];
const BULGARIA_ZOOM = 7;
// Padded a bit beyond the country's real extent so border settlements are
// never clipped when panning to the edge.
const BULGARIA_BOUNDS: [[number, number], [number, number]] = [
    [21.9, 40.7],
    [29.1, 44.7],
];
const SEARCH_RESULT_ZOOM = 12;

const apiKey = process.env.NEXT_PUBLIC_MAPTILER_API_KEY;

type PublicMapCanvasProps = {
    readonly pins: readonly PublicMapPin[];
    readonly className?: string;
};

export function PublicMapCanvas({ pins, className }: PublicMapCanvasProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasDescriptionId = useId();
    const t = useTranslator();
    const searchPlaceholder = t(str.core.map.searchPlaceholder);
    const missingApiKeyMessage = t(str.core.map.missingApiKeyMessage);

    // Kept fresh through refs so marker rebuilds (mount, and every pins change)
    // always use the latest values without needing the map-init effect (which
    // must run exactly once) to depend on them.
    const pinsRef = useRef(pins);
    const searchPlaceholderRef = useRef(searchPlaceholder);
    const sdkRef = useRef<typeof import("@maptiler/sdk") | null>(null);
    const mapRef = useRef<MaptilerMap | null>(null);
    const markersRef = useRef<Marker[]>([]);
    const popupRootsRef = useRef<Root[]>([]);
    const geocodingControlRef = useRef<InstanceType<
        typeof import("@maptiler/geocoding-control/maptilersdk").GeocodingControl
    > | null>(null);

    useEffect(() => {
        pinsRef.current = pins;
        searchPlaceholderRef.current = searchPlaceholder;
    });

    useEffect(() => {
        geocodingControlRef.current?.setOptions({
            placeholder: searchPlaceholder,
        });
    }, [searchPlaceholder]);

    // Clears the previous marker set and builds a fresh one from the latest
    // pins, without touching the map instance or the search control — so
    // switching the active map view keeps pan/zoom and any in-progress search
    // intact instead of resetting the whole map.
    function rebuildMarkers() {
        const sdk = sdkRef.current;
        const map = mapRef.current;
        if (!sdk || !map) {
            return;
        }

        for (const marker of markersRef.current) {
            marker.remove();
        }
        markersRef.current = [];

        // Deferred: unmounting a root synchronously from inside this passive
        // effect can fire while React is still finishing the render that
        // changed `pins`, which trips React's cross-root re-entrancy guard
        // ("Attempted to synchronously unmount a root while React was
        // already rendering").
        const rootsToUnmount = popupRootsRef.current;
        queueMicrotask(() => {
            for (const root of rootsToUnmount) {
                root.unmount();
            }
        });
        popupRootsRef.current = [];

        for (const pin of pinsRef.current) {
            const marker = new sdk.Marker({
                draggable: false,
                color: "#F16702",
            }).setLngLat([pin.geoLng, pin.geoLat]);

            const popupContainer = document.createElement("div");
            const root = createRoot(popupContainer);
            root.render(<PublicMapPopupContent {...pin} />);
            popupRootsRef.current.push(root);

            const popup = new sdk.Popup({
                maxWidth: "260px",
            }).setDOMContent(popupContainer);
            marker.setPopup(popup);
            marker.addTo(map);
            markersRef.current.push(marker);
        }
    }

    // biome-ignore lint/correctness/useExhaustiveDependencies: initializes the map exactly once; the pins effect below rebuilds markers on every later change.
    useEffect(() => {
        if (!apiKey || !containerRef.current) {
            return;
        }

        let disposed = false;

        async function init() {
            const [sdk, geocoding] = await Promise.all([
                import("@maptiler/sdk"),
                import("@maptiler/geocoding-control/maptilersdk"),
            ]);

            if (disposed || !containerRef.current) {
                return;
            }

            sdk.config.apiKey = apiKey as string;
            sdkRef.current = sdk;

            const map = new sdk.Map({
                container: containerRef.current,
                style: sdk.MapStyle.STREETS,
                center: BULGARIA_CENTER,
                zoom: BULGARIA_ZOOM,
                maxBounds: BULGARIA_BOUNDS,
            });
            map.fitBounds(BULGARIA_BOUNDS, { duration: 0, padding: 24 });
            mapRef.current = map;

            rebuildMarkers();

            const control = new geocoding.GeocodingControl({
                country: "bg",
                marker: false,
                showResultMarkers: false,
                placeholder: searchPlaceholderRef.current,
            });
            geocodingControlRef.current = control;
            map.addControl(control);

            control.on("pick", (event) => {
                const center = event.feature?.center;
                if (center) {
                    map.flyTo({ center, zoom: SEARCH_RESULT_ZOOM });
                }
            });
        }

        init();

        return () => {
            disposed = true;
            for (const marker of markersRef.current) {
                marker.remove();
            }
            markersRef.current = [];

            const rootsToUnmount = popupRootsRef.current;
            queueMicrotask(() => {
                for (const root of rootsToUnmount) {
                    root.unmount();
                }
            });
            popupRootsRef.current = [];
            mapRef.current?.remove();
            mapRef.current = null;
            sdkRef.current = null;
            geocodingControlRef.current = null;
        };
    }, []);

    // biome-ignore lint/correctness/useExhaustiveDependencies: rebuildMarkers reads the latest pins through pinsRef, so it only needs to rerun when the pins identity changes.
    useEffect(() => {
        rebuildMarkers();
    }, [pins]);

    if (!apiKey) {
        return (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-muted-foreground">
                {missingApiKeyMessage}
            </div>
        );
    }

    return (
        // The map is a supplementary view: its markers are drawn imperatively
        // by the SDK and are not reachable by assistive technology. The public
        // registers carry every record it shows, so the region is named and
        // points at that alternative rather than mirroring the pins in the DOM.
        // The SDK owns the inner element's children, so the description sits
        // outside it and is referenced by id.
        <section
            aria-describedby={canvasDescriptionId}
            aria-label={t(str.core.map.canvasLabel)}
        >
            <p className="sr-only" id={canvasDescriptionId}>
                {t(str.core.map.canvasDescription)}
            </p>
            <div
                className={cn(
                    "public-map-canvas",
                    className ??
                        "h-[70vh] w-full overflow-hidden rounded-lg border border-slate-200",
                )}
                ref={containerRef}
            />
        </section>
    );
}
