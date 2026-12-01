import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const terminateProcedureSchema = z.object({
    procedureId: uuIdSchema,
});

export type TerminateProcedureFormInput = z.input<
    typeof terminateProcedureSchema
>;
