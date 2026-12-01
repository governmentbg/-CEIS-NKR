import { IconArrowDown, IconArrowUp } from "@tabler/icons-react";

import { ProcedureBatchTimelineStaticBadge } from "@/components/common/procedure-batch-timeline-badge";
import { Badge } from "@/components/ui/badge";
import type { PublicMapPin } from "./public-map-pin";

// Rendered into a MapTiler popup's detached DOM node via a standalone React
// root (see public-map-canvas.tsx), which has no LocalizationProvider
// ancestor. Every string here must already be translated by the caller —
// this component itself must never call a hook.
type PublicMapPopupContentProps = Omit<
    PublicMapPin,
    "id" | "geoLat" | "geoLng" | "status"
>;

export function PublicMapPopupContent({
    title,
    publicationNumberLabel,
    batchTimelineLabel,
    locationText,
    statusLabel,
    statusVariant,
    isAboveEuropeanThreshold,
    thresholdLabel,
    detailsHref,
    detailsLabel,
}: PublicMapPopupContentProps) {
    return (
        <div className="grid min-w-56 gap-2 p-1 text-sm">
            <p className="font-medium text-foreground">{title}</p>
            <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="outline">{publicationNumberLabel}</Badge>
                <Badge variant={statusVariant}>{statusLabel}</Badge>
                {thresholdLabel !== null && (
                    <Badge variant="outline">
                        {isAboveEuropeanThreshold ? (
                            <IconArrowUp />
                        ) : (
                            <IconArrowDown />
                        )}
                        {thresholdLabel}
                    </Badge>
                )}
            </div>
            {batchTimelineLabel !== null && (
                <ProcedureBatchTimelineStaticBadge label={batchTimelineLabel} />
            )}
            {locationText !== null && (
                <p className="text-muted-foreground">{locationText}</p>
            )}
            <a
                className="font-medium text-primary underline-offset-4 hover:underline"
                href={detailsHref}
                target="_blank"
                rel="noopener noreferrer"
            >
                {detailsLabel}
            </a>
        </div>
    );
}
