import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const createProcedureComplaintSchema = z.object({
    procedureId: uuIdSchema,
});

export type CreateProcedureComplaintFormInput = z.input<
    typeof createProcedureComplaintSchema
>;
