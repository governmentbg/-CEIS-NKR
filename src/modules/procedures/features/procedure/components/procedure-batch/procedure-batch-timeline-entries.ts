import type { ProcedureBatchTimelineEntry } from "@/components/common/procedure-batch-timeline";
import type { ProcedureBatchTimelineRow } from "../../infrastructure/models/procedure-read-models";

export function toWorkspaceBatchTimelineEntries(
    organizationId: string,
    procedures: readonly ProcedureBatchTimelineRow[],
): ProcedureBatchTimelineEntry[] {
    return procedures.map((procedure) => ({
        id: procedure.id,
        repeatOfProcedureId: procedure.repeatOfProcedureId,
        status: procedure.status,
        createdAt: procedure.createdAt,
        publishedAt: procedure.noticePublishedAt,
        href: `/concedent/${organizationId}/procedures/${procedure.id}`,
    }));
}
