import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const updateConcessionDocumentCurrentVersionSchema = z.object({
    concessionDocumentId: uuIdSchema,
    documentId: uuIdSchema,
});

export type UpdateConcessionDocumentCurrentVersionFormInput = z.input<
    typeof updateConcessionDocumentCurrentVersionSchema
>;
export type UpdateConcessionDocumentCurrentVersionInput = z.output<
    typeof updateConcessionDocumentCurrentVersionSchema
>;
