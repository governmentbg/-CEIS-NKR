import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const createProcedureCorrigendumSchema = z.object({
    procedureId: uuIdSchema,
});

export type CreateProcedureCorrigendumInput = z.input<
    typeof createProcedureCorrigendumSchema
>;
