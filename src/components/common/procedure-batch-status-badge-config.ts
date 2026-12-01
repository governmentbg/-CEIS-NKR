import type { VariantProps } from "class-variance-authority";

import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-keywords";
import type { badgeVariants } from "@/components/ui/badge";

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

/**
 * Mirrors the procedures module's `ProcedureBatchStatus`, which a shared
 * component may not import. The two are tied together by a compile-time check
 * in that module, so adding a status there fails the build until this map
 * gains it.
 */
const ProcedureBatchStatus = {
    Open: "OPEN",
    Closed: "CLOSED",
} as const;

/** The statuses this badge renders, so the owning module can assert they match. */
export type ProcedureBatchStatusBadgeStatus =
    (typeof ProcedureBatchStatus)[keyof typeof ProcedureBatchStatus];

// Kept in a plain (non "use client") module so server components, like the
// public register cards, can read these alongside the client-only badge.
export const statusKeywords: Record<ProcedureBatchStatusBadgeStatus, Keyword> =
    {
        [ProcedureBatchStatus.Open]: str.procedures.batch.statuses.open,
        [ProcedureBatchStatus.Closed]: str.procedures.batch.statuses.closed,
    };

// The same pair the procedure uses for OPEN and COMPLETED.
export const statusBadgeVariants: Record<
    ProcedureBatchStatusBadgeStatus,
    BadgeVariant
> = {
    [ProcedureBatchStatus.Open]: "success",
    [ProcedureBatchStatus.Closed]: "destructive",
};
