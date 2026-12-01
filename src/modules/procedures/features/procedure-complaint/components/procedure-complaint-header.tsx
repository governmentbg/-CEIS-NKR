"use client";

import { IconArrowLeft } from "@tabler/icons-react";
import Link from "next/link";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { Button } from "@/components/ui/button";
import type { ProcedureComplaintStatus } from "../domain/procedure-complaint-status";
import { ProcedureComplaintStatusBadge } from "./procedure-complaint-status-badge";

export function ProcedureComplaintHeader({
    basePath,
    status,
}: {
    readonly basePath: string;
    readonly status: ProcedureComplaintStatus;
}) {
    const t = useTranslator();

    return (
        <div className="flex flex-wrap items-center gap-3">
            <Button
                color="blue"
                emphasis="tertiary"
                nativeButton={false}
                render={<Link href={`${basePath}/complaints`} />}
                size="sm"
            >
                <IconArrowLeft />
                {t(str.procedures.complaints.backToList)}
            </Button>
            <span className="text-sm text-muted-foreground">
                {t(str.procedures.complaints.statusLabel)}
            </span>
            <ProcedureComplaintStatusBadge status={status} />
        </div>
    );
}
