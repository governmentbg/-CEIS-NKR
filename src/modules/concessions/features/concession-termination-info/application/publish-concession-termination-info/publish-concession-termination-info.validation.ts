import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const publishConcessionTerminationInfoSchema = z.object({
    terminationInfoId: uuIdSchema,
});

export type PublishConcessionTerminationInfoInput = z.input<
    typeof publishConcessionTerminationInfoSchema
>;
