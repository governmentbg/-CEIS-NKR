import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { ProcedureStatus } from "../domain/procedure-status";
import type { ProcedureBatchTimelineRow } from "./models/procedure-read-models";

export const batchTimelineProceduresArgs = {
    where: { status: { not: ProcedureStatus.Deleted } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
        id: true,
        repeatOfProcedureId: true,
        status: true,
        createdAt: true,
        publications: {
            where: {
                kind: "CONCESSION_NOTICE",
                status: "published",
                publishedAt: { not: null },
            },
            select: { publishedAt: true },
            take: 1,
        },
    },
} satisfies Prisma.ProcedureBatch$proceduresArgs;

type BatchTimelineProcedure = Prisma.ProcedureGetPayload<{
    select: typeof batchTimelineProceduresArgs.select;
}>;

export function toBatchTimelineRow(
    procedure: BatchTimelineProcedure,
): ProcedureBatchTimelineRow {
    return {
        id: procedure.id,
        repeatOfProcedureId: procedure.repeatOfProcedureId,
        status: procedure.status as ProcedureStatus,
        createdAt: procedure.createdAt,
        noticePublishedAt: procedure.publications[0]?.publishedAt ?? null,
    };
}
