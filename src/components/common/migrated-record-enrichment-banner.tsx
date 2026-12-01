"use client";

import Link from "next/link";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";

export function MigratedRecordEnrichmentBanner({
    basicDataHref,
}: {
    readonly basicDataHref: string;
}) {
    const t = useTranslator();

    return (
        <NkrMessage
            description={str.common.migratedRecord.enrichment.banner}
            variant="warning"
        >
            <p>
                <Link
                    className="font-medium underline underline-offset-2"
                    href={basicDataHref}
                >
                    {t(str.common.migratedRecord.enrichment.goToBasicData)}
                </Link>
            </p>
        </NkrMessage>
    );
}
