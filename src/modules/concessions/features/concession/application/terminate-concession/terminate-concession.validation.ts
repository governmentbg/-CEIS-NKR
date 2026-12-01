import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const terminateConcessionSchema = z.object({
    concessionId: uuIdSchema,
});

export type TerminateConcessionFormInput = z.input<
    typeof terminateConcessionSchema
>;
