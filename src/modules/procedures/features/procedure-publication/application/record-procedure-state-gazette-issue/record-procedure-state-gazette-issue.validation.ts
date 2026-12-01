import { z } from "zod";

import {
    calendarDateSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";

// The wire shape only, as for the confirmation: an unanswered field reaches the
// entity, which reports it against its own path.
export const recordProcedureStateGazetteIssueSchema = z.object({
    procedurePublicationId: uuIdSchema,
    stateGazetteIssueNumber: z.string(),
    stateGazetteIssueDate: calendarDateSchema.nullable(),
});

export type RecordProcedureStateGazetteIssueInput = z.input<
    typeof recordProcedureStateGazetteIssueSchema
>;
