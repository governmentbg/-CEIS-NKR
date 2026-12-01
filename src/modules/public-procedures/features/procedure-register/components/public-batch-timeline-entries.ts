import type { ProcedureBatchTimelineEntry } from "@/components/common/procedure-batch-timeline";
import type { PublicBatchTimelineProcedure } from "../infrastructure/models/public-procedure-register-read-models";

export function toPublicBatchTimelineEntries(
    procedures: readonly PublicBatchTimelineProcedure[],
): ProcedureBatchTimelineEntry[] {
    return procedures.map((procedure) => ({
        id: procedure.id,
        repeatOfProcedureId: procedure.repeatOfProcedureId,
        status: procedure.status,
        createdAt: null,
        publishedAt: procedure.noticePublishedAt,
        href: `/procedures/${procedure.id}`,
    }));
}
