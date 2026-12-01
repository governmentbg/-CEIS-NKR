import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const deleteConcessionExecutionInfoSchema = z.object({
    executionInfoId: uuIdSchema,
});

export type DeleteConcessionExecutionInfoInput = z.input<
    typeof deleteConcessionExecutionInfoSchema
>;
