"use client";

import Link from "next/link";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";

export function WorkingCopyEnrichmentBanner({
    workingCopyHref,
}: {
    readonly workingCopyHref: string | null;
}) {
    const t = useTranslator();

    return (
        <NkrMessage
            description={
                str.common.migratedRecord.enrichment.workingCopyOriginalBanner
            }
            variant="warning"
        >
            <p>
                {workingCopyHref === null ? (
                    t(
                        str.common.migratedRecord.enrichment
                            .workingCopyNotCreated,
                    )
                ) : (
                    <Link
                        className="font-medium underline underline-offset-2"
                        href={workingCopyHref}
                    >
                        {t(
                            str.common.migratedRecord.enrichment
                                .goToWorkingCopy,
                        )}
                    </Link>
                )}
            </p>
        </NkrMessage>
    );
}
