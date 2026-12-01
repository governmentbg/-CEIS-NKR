import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const deleteProcedureComplaintSchema = z.object({
    procedureComplaintId: uuIdSchema,
});

export type DeleteProcedureComplaintFormInput = z.input<
    typeof deleteProcedureComplaintSchema
>;
