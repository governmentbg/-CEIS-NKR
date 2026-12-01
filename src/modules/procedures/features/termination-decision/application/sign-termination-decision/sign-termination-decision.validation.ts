import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import {
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";

export const signTerminationDecisionSchema = z.object({
    terminationDecisionId: uuIdSchema,
    signedDocumentId: uuIdSchema,
    decisionNumber: requiredStringSchema,
    decisionDate: z.date({ error: str.core.validation.required }),
});

export type SignTerminationDecisionFormInput = z.input<
    typeof signTerminationDecisionSchema
>;
export type SignTerminationDecisionInput = z.output<
    typeof signTerminationDecisionSchema
>;
