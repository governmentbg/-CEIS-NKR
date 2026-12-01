import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const validateConcessionExecutionInfoDraftSchema = z.object({
    executionInfoId: uuIdSchema,
});

export type ValidateConcessionExecutionInfoDraftInput = z.input<
    typeof validateConcessionExecutionInfoDraftSchema
>;
