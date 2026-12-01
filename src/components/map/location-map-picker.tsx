"use client";

import "@maptiler/sdk/dist/maptiler-sdk.css";

import type { Map as MaptilerMap, Marker } from "@maptiler/sdk";
import { useEffect, useRef } from "react";

const BULGARIA_CENTER: [number, number] = [25.4858, 42.7339];
const DEFAULT_ZOOM = 6;
const SELECTED_ZOOM = 14;

const apiKey = process.env.NEXT_PUBLIC_MAPTILER_API_KEY;

type LocationMapPickerProps = {
    readonly latitude: number | null;
    readonly longitude: number | null;
    readonly onChangeAction: (latitude: number, longitude: number) => void;
    readonly searchPlaceholder?: string;
    readonly missingApiKeyMessage: string;
    readonly className?: string;
    /** Browse-only: the map still pans and zooms but cannot move the marker. */
    readonly readOnly?: boolean;
};

export function LocationMapPicker({
    latitude,
    longitude,
    onChangeAction,
    searchPlaceholder,
    missingApiKeyMessage,
    className,
    readOnly = false,
}: LocationMapPickerProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<MaptilerMap | null>(null);
    const markerRef = useRef<Marker | null>(null);
    // Keep the latest callback without re-running the init effect on every
    // render. A disabled fieldset cannot reach the map canvas, so read-only is
    // enforced at the single point every click, drag and search result flows
    // through rather than on each handler.
    const onChangeRef = useRef(onChangeAction);
    const readOnlyRef = useRef(readOnly);

    useEffect(() => {
        onChangeRef.current = readOnly ? () => undefined : onChangeAction;
        readOnlyRef.current = readOnly;
    });

    // biome-ignore lint/correctness/useExhaustiveDependencies: initialize the map exactly once; the callback is read through a ref and later coordinate/label changes are applied by the sync effect below rather than by rebuilding the map.
    useEffect(() => {
        if (!apiKey || !containerRef.current) {
            return;
        }

        let disposed = false;
        let map: MaptilerMap | null = null;

        async function init() {
            const [sdk, geocoding] = await Promise.all([
                import("@maptiler/sdk"),
                import("@maptiler/geocoding-control/maptilersdk"),
            ]);

            if (disposed || !containerRef.current) {
                return;
            }

            sdk.config.apiKey = apiKey as string;

            map = new sdk.Map({
                container: containerRef.current,
                style: sdk.MapStyle.STREETS,
                center:
                    latitude !== null && longitude !== null
                        ? [longitude, latitude]
                        : BULGARIA_CENTER,
                zoom:
                    latitude !== null && longitude !== null
                        ? SELECTED_ZOOM
                        : DEFAULT_ZOOM,
            });
            mapRef.current = map;

            const control = new geocoding.GeocodingControl({
                country: "bg",
                placeholder: searchPlaceholder,
                marker: false,
            });
            map.addControl(control);

            control.on("pick", (event) => {
                const center = event.feature?.center;
                if (center && !readOnlyRef.current) {
                    placeMarker(sdk, center[1], center[0]);
                    onChangeRef.current(center[1], center[0]);
                }
            });

            map.on("click", (event) => {
                if (readOnlyRef.current) {
                    return;
                }
                placeMarker(sdk, event.lngLat.lat, event.lngLat.lng);
                onChangeRef.current(event.lngLat.lat, event.lngLat.lng);
            });

            if (latitude !== null && longitude !== null) {
                placeMarker(sdk, latitude, longitude);
            }
        }

        function placeMarker(
            sdk: typeof import("@maptiler/sdk"),
            lat: number,
            lng: number,
        ) {
            if (!map) {
                return;
            }
            if (markerRef.current) {
                markerRef.current.setLngLat([lng, lat]);
                return;
            }
            const marker = new sdk.Marker({
                draggable: !readOnlyRef.current,
                color: "#F16702",
            })
                .setLngLat([lng, lat])
                .addTo(map);
            marker.on("dragend", () => {
                const position = marker.getLngLat();
                onChangeRef.current(position.lat, position.lng);
            });
            markerRef.current = marker;
        }

        init();

        return () => {
            disposed = true;
            markerRef.current?.remove();
            markerRef.current = null;
            map?.remove();
            mapRef.current = null;
        };
    }, []);

    // Reflect coordinate changes coming from outside the map (e.g. the user
    // typing into the latitude/longitude inputs) onto the marker and viewport.
    useEffect(() => {
        const map = mapRef.current;
        if (!map || latitude === null || longitude === null) {
            return;
        }
        let cancelled = false;
        import("@maptiler/sdk").then((sdk) => {
            if (cancelled || !mapRef.current) {
                return;
            }
            if (markerRef.current) {
                markerRef.current.setLngLat([longitude, latitude]);
            } else {
                markerRef.current = new sdk.Marker({
                    draggable: !readOnlyRef.current,
                    color: "#F16702",
                })
                    .setLngLat([longitude, latitude])
                    .addTo(map);
                markerRef.current.on("dragend", () => {
                    const position = markerRef.current?.getLngLat();
                    if (position) {
                        onChangeRef.current(position.lat, position.lng);
                    }
                });
            }
            map.easeTo({ center: [longitude, latitude] });
        });
        return () => {
            cancelled = true;
        };
    }, [latitude, longitude]);

    // The marker outlives a change of `readOnly`, so its draggability is synced
    // separately from the creation sites above.
    useEffect(() => {
        markerRef.current?.setDraggable(!readOnly);
    }, [readOnly]);

    if (!apiKey) {
        return (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-muted-foreground">
                {missingApiKeyMessage}
            </div>
        );
    }

    return (
        <div
            ref={containerRef}
            className={
                className ??
                "h-80 w-full overflow-hidden rounded-lg border border-slate-200"
            }
        />
    );
}
