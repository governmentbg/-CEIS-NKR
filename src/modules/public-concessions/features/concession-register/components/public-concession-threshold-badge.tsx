"use client";

import { IconArrowDown, IconArrowUp } from "@tabler/icons-react";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { Badge } from "@/components/ui/badge";

// The register's own copy of the threshold badge rather than the workspace's:
// this one sits on a tinted band, so it needs the opaque `white` variant, and a
// public page should not be styled by a component the workspace is free to
// restyle.
export function PublicConcessionThresholdBadge({
    isAboveEuropeanThreshold,
}: {
    // Null for a concession created directly under a special law, where the
    // threshold does not apply at all rather than being unknown.
    readonly isAboveEuropeanThreshold: boolean | null;
}) {
    const t = useTranslator();

    if (isAboveEuropeanThreshold === null) {
        return null;
    }

    return (
        <Badge variant="white">
            {isAboveEuropeanThreshold ? <IconArrowUp /> : <IconArrowDown />}
            {t(
                isAboveEuropeanThreshold
                    ? str.concessions.publicRegister.euThreshold.above
                    : str.concessions.publicRegister.euThreshold.below,
            )}
        </Badge>
    );
}
