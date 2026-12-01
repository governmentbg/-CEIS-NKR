import { z } from "zod";
import { str } from "@/building-blocks/application/localization";
import {
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { ConcessionDocumentDescriptionMaxLength } from "../../domain/concession-document";
import { ConcessionDocumentType } from "../../domain/concession-document-type";

const concessionDocumentTypeValues = Object.values(ConcessionDocumentType) as [
    ConcessionDocumentType,
    ...ConcessionDocumentType[],
];

export const createConcessionDocumentSchema = z.object({
    concessionId: uuIdSchema,
    documentId: uuIdSchema,
    type: z.enum(concessionDocumentTypeValues, {
        error: str.core.validation.invalid,
    }),
    description: requiredStringSchema.pipe(
        maxLengthStringSchema(ConcessionDocumentDescriptionMaxLength),
    ),
});

export type CreateConcessionDocumentFormInput = z.input<
    typeof createConcessionDocumentSchema
>;
export type CreateConcessionDocumentInput = z.output<
    typeof createConcessionDocumentSchema
>;
