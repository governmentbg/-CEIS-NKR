import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const deleteProcedureSchema = z.object({
    procedureId: uuIdSchema,
});

export type DeleteProcedureFormInput = z.input<typeof deleteProcedureSchema>;
