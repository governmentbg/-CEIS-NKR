import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const createConcessionTerminationInfoSchema = z.object({
    concessionId: uuIdSchema,
});

export type CreateConcessionTerminationInfoInput = z.input<
    typeof createConcessionTerminationInfoSchema
>;
