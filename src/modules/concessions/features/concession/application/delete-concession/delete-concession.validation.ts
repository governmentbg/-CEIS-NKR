import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const deleteConcessionSchema = z.object({
    concessionId: uuIdSchema,
});

export type DeleteConcessionFormInput = z.input<typeof deleteConcessionSchema>;
