"use client";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { cn } from "@/components/lib/utils";

export function AwaitingEnrichmentBadge({
    className,
}: {
    readonly className?: string;
}) {
    const t = useTranslator();

    return (
        <span
            className={cn(
                "inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full border border-orange-300 bg-orange-50 py-0.5 pr-2 pl-1.5 font-medium text-orange-900 text-xs",
                className,
            )}
        >
            <span aria-hidden="true" className="relative flex size-2">
                <span className="absolute inline-flex size-full rounded-full bg-orange-400 opacity-75 motion-safe:animate-ping" />
                <span className="relative inline-flex size-2 rounded-full bg-orange-500" />
            </span>
            {t(str.common.migratedRecord.enrichment.awaitingBadge)}
        </span>
    );
}
