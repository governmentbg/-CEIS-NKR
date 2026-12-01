import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import {
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";

export const signAmendmentDecisionSchema = z.object({
    amendmentDecisionId: uuIdSchema,
    signedDocumentId: uuIdSchema,
    decisionNumber: requiredStringSchema,
    decisionDate: z.date({ error: str.core.validation.required }),
});

export type SignAmendmentDecisionFormInput = z.input<
    typeof signAmendmentDecisionSchema
>;
export type SignAmendmentDecisionInput = z.output<
    typeof signAmendmentDecisionSchema
>;
