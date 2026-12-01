"use client";

import { useTranslator } from "@/building-blocks/application/localization-client";
import { Badge } from "@/components/ui/badge";
import {
    type ProcedureBatchStatusBadgeStatus,
    statusBadgeVariants,
    statusKeywords,
} from "./procedure-batch-status-badge-config";

export function ProcedureBatchStatusBadge({
    status,
}: {
    readonly status: ProcedureBatchStatusBadgeStatus;
}) {
    const t = useTranslator();

    return (
        <Badge variant={statusBadgeVariants[status]}>
            {t(statusKeywords[status])}
        </Badge>
    );
}
