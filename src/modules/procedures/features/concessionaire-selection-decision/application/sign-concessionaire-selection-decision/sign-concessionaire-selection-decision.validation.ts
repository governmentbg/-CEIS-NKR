import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import {
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";

export const signConcessionaireSelectionDecisionSchema = z.object({
    concessionaireSelectionDecisionId: uuIdSchema,
    signedDocumentId: uuIdSchema,
    decisionNumber: requiredStringSchema,
    decisionDate: z.date({ error: str.core.validation.required }),
});

export type SignConcessionaireSelectionDecisionFormInput = z.input<
    typeof signConcessionaireSelectionDecisionSchema
>;
export type SignConcessionaireSelectionDecisionInput = z.output<
    typeof signConcessionaireSelectionDecisionSchema
>;
