import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const publishProcedureSchema = z.object({
    procedureId: uuIdSchema,
});

export type PublishProcedureInput = z.input<typeof publishProcedureSchema>;
