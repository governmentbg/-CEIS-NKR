import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const generateConcessionaireSelectionDecisionDocumentSchema = z.object({
    concessionaireSelectionDecisionId: uuIdSchema,
});

export type GenerateConcessionaireSelectionDecisionDocumentFormInput = z.input<
    typeof generateConcessionaireSelectionDecisionDocumentSchema
>;
export type GenerateConcessionaireSelectionDecisionDocumentInput = z.output<
    typeof generateConcessionaireSelectionDecisionDocumentSchema
>;
