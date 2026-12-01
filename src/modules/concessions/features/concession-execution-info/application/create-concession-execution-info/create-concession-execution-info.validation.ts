import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const createConcessionExecutionInfoSchema = z.object({
    concessionId: uuIdSchema,
    // The shape alone is checked here; the bounds — the current year and the
    // contract's signing year — are the domain rule's, since only it holds the
    // concession.
    reportingYear: z
        .number({ error: str.concessions.executionInfo.errors.yearInvalid })
        .int({ error: str.concessions.executionInfo.errors.yearInvalid }),
});

export type CreateConcessionExecutionInfoInput = z.input<
    typeof createConcessionExecutionInfoSchema
>;
