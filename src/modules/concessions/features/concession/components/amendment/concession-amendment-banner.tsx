"use client";

import Link from "next/link";

import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";

function bannerKeyword(
    isEnrichmentWorkingCopy: boolean,
    isLotFormConcession: boolean,
): Keyword {
    if (isEnrichmentWorkingCopy) {
        return str.common.migratedRecord.enrichment.workingCopyBanner;
    }

    return isLotFormConcession
        ? str.concessions.amendment.lotFormBanner
        : str.concessions.amendment.banner;
}

export function ConcessionAmendmentBanner({
    isEnrichmentWorkingCopy,
    isLotFormConcession,
    organizationId,
    originalConcessionId,
}: {
    readonly isEnrichmentWorkingCopy: boolean;
    readonly isLotFormConcession: boolean;
    readonly organizationId: string;
    readonly originalConcessionId: string;
}) {
    const t = useTranslator();

    return (
        <NkrMessage
            className="border-orange-200 bg-orange-100 text-blue-900 *:data-[slot=alert-description]:text-blue-900"
            variant="warning"
        >
            <span className="flex flex-wrap items-center gap-x-2">
                {t(bannerKeyword(isEnrichmentWorkingCopy, isLotFormConcession))}
                <Link
                    className="font-medium underline underline-offset-2"
                    href={`/concedent/${organizationId}/concessions/${originalConcessionId}`}
                >
                    {t(str.concessions.amendment.goToOriginal)}
                </Link>
            </span>
        </NkrMessage>
    );
}
