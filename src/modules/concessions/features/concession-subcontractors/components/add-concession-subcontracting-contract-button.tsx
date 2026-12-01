"use client";

import Link from "next/link";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    AwaitingEnrichmentLockTooltip,
    useAwaitingEnrichmentLock,
} from "@/components/common/awaiting-enrichment-lock";
import { Button } from "@/components/ui/button";

export function AddConcessionSubcontractingContractButton({
    href,
}: {
    readonly href: string;
}) {
    const t = useTranslator();
    const isLocked = useAwaitingEnrichmentLock();
    const label = t(str.concessions.subcontracting.contracts.addContract);

    if (isLocked) {
        return (
            <AwaitingEnrichmentLockTooltip isLocked>
                <Button disabled type="button">
                    {label}
                </Button>
            </AwaitingEnrichmentLockTooltip>
        );
    }

    return (
        <Button nativeButton={false} render={<Link href={href} />}>
            {label}
        </Button>
    );
}
