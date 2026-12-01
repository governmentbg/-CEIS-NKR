import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const publishConcessionAmendmentSchema = z.object({
    concessionId: uuIdSchema,
});

export type PublishConcessionAmendmentInput = z.input<
    typeof publishConcessionAmendmentSchema
>;
