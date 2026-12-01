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
export function PublicProcedureThresholdBadge({
    isAboveEuropeanThreshold,
}: {
    readonly isAboveEuropeanThreshold: boolean;
}) {
    const t = useTranslator();

    return (
        <Badge variant="white">
            {isAboveEuropeanThreshold ? <IconArrowUp /> : <IconArrowDown />}
            {t(
                isAboveEuropeanThreshold
                    ? str.procedures.myProcedures.euThreshold.above
                    : str.procedures.myProcedures.euThreshold.below,
            )}
        </Badge>
    );
}
