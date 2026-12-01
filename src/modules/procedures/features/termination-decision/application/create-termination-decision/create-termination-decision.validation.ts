import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const createTerminationDecisionSchema = z.object({
    procedureId: uuIdSchema,
});

export type CreateTerminationDecisionFormInput = z.input<
    typeof createTerminationDecisionSchema
>;
