import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const suspendProcedureSchema = z.object({
    procedureId: uuIdSchema,
});

export type SuspendProcedureFormInput = z.input<typeof suspendProcedureSchema>;
