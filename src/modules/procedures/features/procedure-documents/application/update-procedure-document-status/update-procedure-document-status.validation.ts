import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const updateProcedureDocumentStatusSchema = z.object({
    procedureDocumentId: uuIdSchema,
});

export type UpdateProcedureDocumentStatusFormInput = z.input<
    typeof updateProcedureDocumentStatusSchema
>;
export type UpdateProcedureDocumentStatusInput = z.output<
    typeof updateProcedureDocumentStatusSchema
>;
