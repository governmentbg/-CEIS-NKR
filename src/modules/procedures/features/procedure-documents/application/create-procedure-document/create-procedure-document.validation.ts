import { z } from "zod";
import { str } from "@/building-blocks/application/localization";
import {
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { ProcedureDocumentDescriptionMaxLength } from "../../domain/procedure-document";
import { ProcedureDocumentType } from "../../domain/procedure-document-type";

const procedureDocumentTypeValues = Object.values(ProcedureDocumentType) as [
    ProcedureDocumentType,
    ...ProcedureDocumentType[],
];

export const createProcedureDocumentSchema = z.object({
    procedureId: uuIdSchema,
    documentId: uuIdSchema,
    type: z.enum(procedureDocumentTypeValues, {
        error: str.core.validation.invalid,
    }),
    description: requiredStringSchema.pipe(
        maxLengthStringSchema(ProcedureDocumentDescriptionMaxLength),
    ),
});

export type CreateProcedureDocumentFormInput = z.input<
    typeof createProcedureDocumentSchema
>;
export type CreateProcedureDocumentInput = z.output<
    typeof createProcedureDocumentSchema
>;
