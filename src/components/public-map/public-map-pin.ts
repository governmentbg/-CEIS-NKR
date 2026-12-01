import type { VariantProps } from "class-variance-authority";
import type { badgeVariants } from "@/components/ui/badge";

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

/**
 * One pin on the public registry map, already shaped for rendering: every
 * string is pre-translated by the caller. The canvas renders this into a
 * MapTiler popup's detached DOM node (see public-map-canvas.tsx), which has no
 * LocalizationProvider ancestor, so it must never call a hook itself.
 */
export type PublicMapPin = {
    readonly id: string;
    readonly geoLat: number;
    readonly geoLng: number;
    readonly title: string;
    /** Null when the pin has no place to name (a concession under a special law). */
    readonly locationText: string | null;
    readonly publicationNumberLabel: string;
    /** The pin's place in its registry file; null for a concession and for a procedure alone in its file. */
    readonly batchTimelineLabel: string | null;
    /** Raw status code, opaque outside this module tree — used only to filter pins, never displayed. */
    readonly status: string;
    readonly statusLabel: string;
    readonly statusVariant: BadgeVariant;
    /** Raw threshold flag used only to filter pins; null exactly when `thresholdLabel` is null. */
    readonly isAboveEuropeanThreshold: boolean | null;
    /** Null when the pin has no EU-threshold value (a concession under a special law). */
    readonly thresholdLabel: string | null;
    readonly detailsHref: string;
    readonly detailsLabel: string;
};
