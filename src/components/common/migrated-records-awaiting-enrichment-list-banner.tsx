"use client";

import Link from "next/link";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";

const linkClassName = "font-medium underline underline-offset-2";

export function MigratedRecordsAwaitingEnrichmentListBanner({
    count,
    isFiltered,
    filterHref,
    clearFilterHref,
}: {
    readonly count: number;
    readonly isFiltered: boolean;
    readonly filterHref: string;
    readonly clearFilterHref: string;
}) {
    const t = useTranslator();

    if (count === 0 && !isFiltered) {
        return null;
    }

    return (
        <NkrMessage variant="warning">
            <span className="flex flex-wrap items-center gap-x-2">
                {t(str.common.migratedRecord.enrichment.listBanner, { count })}
                {isFiltered ? (
                    <Link className={linkClassName} href={clearFilterHref}>
                        {t(str.common.migratedRecord.enrichment.showAll)}
                    </Link>
                ) : (
                    <Link className={linkClassName} href={filterHref}>
                        {t(str.common.migratedRecord.enrichment.showAwaiting)}
                    </Link>
                )}
            </span>
        </NkrMessage>
    );
}
