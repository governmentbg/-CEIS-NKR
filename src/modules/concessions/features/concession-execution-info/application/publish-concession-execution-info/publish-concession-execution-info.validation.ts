import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const publishConcessionExecutionInfoSchema = z.object({
    executionInfoId: uuIdSchema,
});

export type PublishConcessionExecutionInfoInput = z.input<
    typeof publishConcessionExecutionInfoSchema
>;
