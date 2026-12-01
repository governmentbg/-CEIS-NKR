"use client";

import { useTranslator } from "@/building-blocks/application/localization-client";
import { Badge } from "@/components/ui/badge";
import {
    type ProcedureStatusBadgeStatus,
    statusBadgeVariants,
    statusKeywords,
} from "./procedure-status-badge-config";

export function ProcedureStatusBadge({
    status,
}: {
    readonly status: ProcedureStatusBadgeStatus;
}) {
    const t = useTranslator();

    return (
        <Badge variant={statusBadgeVariants[status]}>
            {t(statusKeywords[status])}
        </Badge>
    );
}
