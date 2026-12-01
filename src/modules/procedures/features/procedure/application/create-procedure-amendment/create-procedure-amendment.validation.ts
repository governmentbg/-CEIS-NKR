import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const createProcedureAmendmentSchema = z.object({
    procedureId: uuIdSchema,
});

export type CreateProcedureAmendmentInput = z.input<
    typeof createProcedureAmendmentSchema
>;
