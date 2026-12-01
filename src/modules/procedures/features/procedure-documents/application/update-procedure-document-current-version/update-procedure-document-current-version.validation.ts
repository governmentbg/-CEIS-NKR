import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const updateProcedureDocumentCurrentVersionSchema = z.object({
    procedureDocumentId: uuIdSchema,
    documentId: uuIdSchema,
});

export type UpdateProcedureDocumentCurrentVersionFormInput = z.input<
    typeof updateProcedureDocumentCurrentVersionSchema
>;
export type UpdateProcedureDocumentCurrentVersionInput = z.output<
    typeof updateProcedureDocumentCurrentVersionSchema
>;
