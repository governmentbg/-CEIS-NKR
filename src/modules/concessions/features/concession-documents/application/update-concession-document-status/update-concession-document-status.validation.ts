import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const updateConcessionDocumentStatusSchema = z.object({
    concessionDocumentId: uuIdSchema,
});

export type UpdateConcessionDocumentStatusFormInput = z.input<
    typeof updateConcessionDocumentStatusSchema
>;
export type UpdateConcessionDocumentStatusInput = z.output<
    typeof updateConcessionDocumentStatusSchema
>;
