import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const createConcessionAmendmentSchema = z.object({
    concessionId: uuIdSchema,
});

export type CreateConcessionAmendmentInput = z.input<
    typeof createConcessionAmendmentSchema
>;
