import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const submitConcessionForPublicationSchema = z.object({
    concessionId: uuIdSchema,
});

export type SubmitConcessionForPublicationInput = z.input<
    typeof submitConcessionForPublicationSchema
>;
