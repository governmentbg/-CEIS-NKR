import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const generateAmendmentDecisionDocumentSchema = z.object({
    amendmentDecisionId: uuIdSchema,
});

export type GenerateAmendmentDecisionDocumentFormInput = z.input<
    typeof generateAmendmentDecisionDocumentSchema
>;
export type GenerateAmendmentDecisionDocumentInput = z.output<
    typeof generateAmendmentDecisionDocumentSchema
>;
