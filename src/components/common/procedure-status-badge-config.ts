import type { VariantProps } from "class-variance-authority";

import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-keywords";
import type { badgeVariants } from "@/components/ui/badge";

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

/**
 * Mirrors the procedures module's `ProcedureStatus`. A "use client" component
 * outside the module cannot import that module's root barrel for just this
 * map: the barrel also re-exports client components whose own dependency
 * chain reaches `next/headers`, which Next.js refuses to bundle into a client
 * component's module graph.
 */
const ProcedureStatus = {
    Draft: "DRAFT",
    PendingPublication: "PENDING_PUBLICATION",
    Open: "OPEN",
    Suspended: "SUSPENDED",
    Completed: "COMPLETED",
    Terminated: "TERMINATED",
    Deleted: "DELETED",
} as const;

/** The statuses this map covers, so the owning module can assert they match. */
export type ProcedureStatusBadgeStatus =
    (typeof ProcedureStatus)[keyof typeof ProcedureStatus];

export const statusKeywords: Record<ProcedureStatusBadgeStatus, Keyword> = {
    [ProcedureStatus.Draft]: str.procedures.myProcedures.statuses.draft,
    [ProcedureStatus.PendingPublication]:
        str.procedures.myProcedures.statuses.pendingPublication,
    [ProcedureStatus.Open]: str.procedures.myProcedures.statuses.open,
    [ProcedureStatus.Suspended]: str.procedures.myProcedures.statuses.suspended,
    [ProcedureStatus.Completed]: str.procedures.myProcedures.statuses.completed,
    [ProcedureStatus.Terminated]:
        str.procedures.myProcedures.statuses.terminated,
    [ProcedureStatus.Deleted]: str.procedures.myProcedures.statuses.deleted,
};

export const statusBadgeVariants: Record<
    ProcedureStatusBadgeStatus,
    BadgeVariant
> = {
    [ProcedureStatus.Draft]: "warning",
    [ProcedureStatus.PendingPublication]: "secondary",
    [ProcedureStatus.Open]: "success",
    [ProcedureStatus.Suspended]: "destructive",
    [ProcedureStatus.Completed]: "destructive",
    [ProcedureStatus.Terminated]: "destructive",
    [ProcedureStatus.Deleted]: "destructive",
};
