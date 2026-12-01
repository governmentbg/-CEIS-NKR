import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const deleteTerminationDecisionSchema = z.object({
    terminationDecisionId: uuIdSchema,
});

export type DeleteTerminationDecisionFormInput = z.input<
    typeof deleteTerminationDecisionSchema
>;
