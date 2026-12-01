import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import {
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";

export const signOpeningDecisionSchema = z.object({
    openingDecisionId: uuIdSchema,
    signedDocumentId: uuIdSchema,
    decisionNumber: requiredStringSchema,
    decisionDate: z.date({ error: str.core.validation.required }),
});

export type SignOpeningDecisionFormInput = z.input<
    typeof signOpeningDecisionSchema
>;
export type SignOpeningDecisionInput = z.output<
    typeof signOpeningDecisionSchema
>;
