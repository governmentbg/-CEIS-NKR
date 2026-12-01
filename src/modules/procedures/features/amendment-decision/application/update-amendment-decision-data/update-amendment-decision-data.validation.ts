import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import {
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { StringType } from "@/building-blocks/domain/string-type";
import { AmendmentDecisionLegalBasis } from "../../domain/amendment-decision-legal-basis";

export const updateAmendmentDecisionDataSchema = z.object({
    amendmentDecisionId: uuIdSchema,
    legalBasisCorrection: z
        .array(
            z.enum(AmendmentDecisionLegalBasis, {
                error: str.core.validation.invalid,
            }),
        )
        .min(1, { error: str.procedures.errors.legalBasisCorrectionRequired }),
    additionalLegalBasis: maxLengthStringSchema(StringType.Text500).nullable(),
    factualCircumstances: requiredStringSchema,
    hasDocumentationChanges: z.boolean().nullable(),
    documentationChanges: z
        .array(
            z.object({
                documentSectionReference: z.string(),
                oldText: z.string(),
                newText: z.string(),
            }),
        )
        .default([]),
    additionalDispositiveItems: z.array(z.string()).default([]),
    signatoryName: requiredStringSchema,
});

export type UpdateAmendmentDecisionDataFormInput = z.input<
    typeof updateAmendmentDecisionDataSchema
>;
export type UpdateAmendmentDecisionDataInput = z.output<
    typeof updateAmendmentDecisionDataSchema
>;
