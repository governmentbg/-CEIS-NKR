import { z } from "zod";
import {
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { ProcedureDocumentDescriptionMaxLength } from "../../domain/procedure-document";

export const updateProcedureDocumentDescriptionSchema = z.object({
    procedureDocumentId: uuIdSchema,
    description: requiredStringSchema.pipe(
        maxLengthStringSchema(ProcedureDocumentDescriptionMaxLength),
    ),
});

export type UpdateProcedureDocumentDescriptionFormInput = z.input<
    typeof updateProcedureDocumentDescriptionSchema
>;
export type UpdateProcedureDocumentDescriptionInput = z.output<
    typeof updateProcedureDocumentDescriptionSchema
>;
