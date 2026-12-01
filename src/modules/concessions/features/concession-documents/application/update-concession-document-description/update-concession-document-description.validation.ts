import { z } from "zod";
import {
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { ConcessionDocumentDescriptionMaxLength } from "../../domain/concession-document";

export const updateConcessionDocumentDescriptionSchema = z.object({
    concessionDocumentId: uuIdSchema,
    description: requiredStringSchema.pipe(
        maxLengthStringSchema(ConcessionDocumentDescriptionMaxLength),
    ),
});

export type UpdateConcessionDocumentDescriptionFormInput = z.input<
    typeof updateConcessionDocumentDescriptionSchema
>;
export type UpdateConcessionDocumentDescriptionInput = z.output<
    typeof updateConcessionDocumentDescriptionSchema
>;
