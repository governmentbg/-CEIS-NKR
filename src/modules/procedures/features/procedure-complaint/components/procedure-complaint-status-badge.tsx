"use client";

import type { VariantProps } from "class-variance-authority";

import { useTranslator } from "@/building-blocks/application/localization-client";
import { Badge, type badgeVariants } from "@/components/ui/badge";
import { ProcedureComplaintStatus } from "../domain/procedure-complaint-status";
import { complaintStatusKeywords } from "./complaint-labels";

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

const statusBadgeVariants: Record<ProcedureComplaintStatus, BadgeVariant> = {
    [ProcedureComplaintStatus.Draft]: "warning",
    [ProcedureComplaintStatus.Filled]: "secondary",
    [ProcedureComplaintStatus.Published]: "default",
};

export function ProcedureComplaintStatusBadge({
    status,
}: {
    readonly status: ProcedureComplaintStatus;
}) {
    const t = useTranslator();

    return (
        <Badge variant={statusBadgeVariants[status]}>
            {t(complaintStatusKeywords[status])}
        </Badge>
    );
}
