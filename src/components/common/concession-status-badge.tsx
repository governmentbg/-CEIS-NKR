"use client";

import { useTranslator } from "@/building-blocks/application/localization-client";
import { Badge } from "@/components/ui/badge";
import {
    type ConcessionStatusBadgeStatus,
    statusBadgeVariants,
    statusKeywords,
} from "./concession-status-badge-config";

export function ConcessionStatusBadge({
    status,
}: {
    readonly status: ConcessionStatusBadgeStatus;
}) {
    const t = useTranslator();

    return (
        <Badge variant={statusBadgeVariants[status]}>
            {t(statusKeywords[status])}
        </Badge>
    );
}
