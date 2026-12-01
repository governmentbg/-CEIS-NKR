import type { Keyword } from "@/building-blocks/application/localization-keywords";
import type { PublicMapPin } from "./public-map-pin";

type Translate = (key: Keyword) => string;

export const publicMapThresholdFilterValue = {
    above: "above",
    below: "below",
} as const;

export type PublicMapThresholdFilterValue =
    (typeof publicMapThresholdFilterValue)[keyof typeof publicMapThresholdFilterValue];

export type PublicMapStatusOption = {
    readonly value: string;
    readonly label: string;
};

export function parsePublicMapStatusFilter(
    value: string | null,
): readonly string[] {
    if (!value) {
        return [];
    }

    return [...new Set(value.split(",").filter(Boolean))];
}

export function serializePublicMapStatusFilter(
    statuses: readonly string[],
): string | undefined {
    return statuses.length > 0 ? statuses.join(",") : undefined;
}

export function parsePublicMapThresholdFilter(
    value: string | null,
): PublicMapThresholdFilterValue | null {
    if (value === publicMapThresholdFilterValue.above) {
        return publicMapThresholdFilterValue.above;
    }
    if (value === publicMapThresholdFilterValue.below) {
        return publicMapThresholdFilterValue.below;
    }

    return null;
}

/**
 * The statuses actually present among the given pins, translated and ordered
 * by the keyword map's own key order. Deriving the option list from the pins
 * rather than a fixed enum means a status with no current pins simply isn't
 * offered, and a shared component never needs to import a module's status enum.
 */
export function toPublicMapStatusOptions<TStatus extends string>(
    pins: readonly { readonly status: string }[],
    keywords: Record<TStatus, Keyword>,
    t: Translate,
): readonly PublicMapStatusOption[] {
    const present = new Set(pins.map((pin) => pin.status));

    return (Object.keys(keywords) as TStatus[])
        .filter((status) => present.has(status))
        .map((status) => ({ value: status, label: t(keywords[status]) }));
}

export function filterPublicMapPins({
    pins,
    statuses,
    threshold,
    text,
}: {
    readonly pins: readonly PublicMapPin[];
    readonly statuses: readonly string[];
    readonly threshold: PublicMapThresholdFilterValue | null;
    readonly text: string;
}): readonly PublicMapPin[] {
    const normalizedText = text.trim().toLocaleLowerCase();

    return pins.filter((pin) => {
        if (statuses.length > 0 && !statuses.includes(pin.status)) {
            return false;
        }

        if (
            threshold === publicMapThresholdFilterValue.above &&
            pin.isAboveEuropeanThreshold !== true
        ) {
            return false;
        }

        if (
            threshold === publicMapThresholdFilterValue.below &&
            pin.isAboveEuropeanThreshold !== false
        ) {
            return false;
        }

        if (
            normalizedText &&
            !pin.title.toLocaleLowerCase().includes(normalizedText)
        ) {
            return false;
        }

        return true;
    });
}
