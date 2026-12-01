import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const completeProcedureSchema = z.object({
    procedureId: uuIdSchema,
});

export type CompleteProcedureFormInput = z.input<
    typeof completeProcedureSchema
>;
