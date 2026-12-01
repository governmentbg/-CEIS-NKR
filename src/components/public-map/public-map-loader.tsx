"use client";

import dynamic from "next/dynamic";
import type { PublicMapPin } from "./public-map-pin";

// Loaded client-side only: the MapTiler SDK touches `window` at import time and
// must never run during server rendering.
const PublicMapCanvas = dynamic(
    () =>
        import("./public-map-canvas").then((module) => module.PublicMapCanvas),
    { ssr: false },
);

type PublicMapLoaderProps = {
    readonly pins: readonly PublicMapPin[];
};

export function PublicMapLoader({ pins }: PublicMapLoaderProps) {
    return <PublicMapCanvas pins={pins} />;
}
