import type { VariantProps } from "class-variance-authority";

import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-keywords";
import type { badgeVariants } from "@/components/ui/badge";

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

/**
 * Mirrors the concessions module's `ConcessionStatus`, which a shared component
 * may not import. The two are tied together by a compile-time check in that
 * module, so adding a status there fails the build until this map gains it.
 */
const ConcessionStatus = {
    Draft: "DRAFT",
    PendingPublication: "PENDING_PUBLICATION",
    Open: "OPEN",
    Terminated: "TERMINATED",
    Deleted: "DELETED",
} as const;

/** The statuses this badge renders, so the owning module can assert they match. */
export type ConcessionStatusBadgeStatus =
    (typeof ConcessionStatus)[keyof typeof ConcessionStatus];

// Kept in a plain (non "use client") module so server components, like the
// public map page, can read these alongside the client-only ConcessionStatusBadge:
// Next.js replaces every export of a "use client" file with a client reference
// on the server, which silently empties plain data exports such as these maps.
export const statusKeywords: Record<ConcessionStatusBadgeStatus, Keyword> = {
    [ConcessionStatus.Draft]: str.concessions.status.draft,
    [ConcessionStatus.PendingPublication]:
        str.concessions.status.pendingPublication,
    [ConcessionStatus.Open]: str.concessions.status.open,
    [ConcessionStatus.Terminated]: str.concessions.status.terminated,
    [ConcessionStatus.Deleted]: str.concessions.status.deleted,
};

export const statusBadgeVariants: Record<
    ConcessionStatusBadgeStatus,
    BadgeVariant
> = {
    [ConcessionStatus.Draft]: "warning",
    [ConcessionStatus.PendingPublication]: "secondary",
    [ConcessionStatus.Open]: "success",
    [ConcessionStatus.Terminated]: "destructive",
    [ConcessionStatus.Deleted]: "destructive",
};
