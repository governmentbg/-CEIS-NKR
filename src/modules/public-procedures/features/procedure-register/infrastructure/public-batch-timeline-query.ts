import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import {
    type PublicProcedureStatus,
    publicProcedureStatuses,
} from "../domain/public-procedure-register-query";
import type { PublicBatchTimelineProcedure } from "./models/public-procedure-register-read-models";

const publishedNoticeWhere = {
    kind: "CONCESSION_NOTICE",
    status: "published",
    publishedAt: { not: null },
} satisfies Prisma.ProcedurePublicationWhereInput;

// The public detail page's visibility rule, so a repeat still being prepared
// gives its registry file no public timeline entry (ADR 0039).
export const publicBatchTimelineProceduresArgs = {
    where: {
        amendmentOfProcedureId: null,
        status: { in: [...publicProcedureStatuses] },
        OR: [
            { publications: { some: publishedNoticeWhere } },
            { isMigrated: true },
        ],
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
        id: true,
        repeatOfProcedureId: true,
        status: true,
        publications: {
            where: publishedNoticeWhere,
            select: { publishedAt: true },
            take: 1,
        },
    },
} satisfies Prisma.ProcedureBatch$proceduresArgs;

type PublicBatchTimelineRow = Prisma.ProcedureGetPayload<{
    select: typeof publicBatchTimelineProceduresArgs.select;
}>;

export function toPublicBatchTimelineProcedure(
    procedure: PublicBatchTimelineRow,
): PublicBatchTimelineProcedure {
    return {
        id: procedure.id,
        repeatOfProcedureId: procedure.repeatOfProcedureId,
        status: procedure.status as PublicProcedureStatus,
        noticePublishedAt: procedure.publications[0]?.publishedAt ?? null,
    };
}
