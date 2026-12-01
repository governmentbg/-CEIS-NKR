import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const deleteConcessionTerminationInfoSchema = z.object({
    terminationInfoId: uuIdSchema,
});

export type DeleteConcessionTerminationInfoInput = z.input<
    typeof deleteConcessionTerminationInfoSchema
>;
