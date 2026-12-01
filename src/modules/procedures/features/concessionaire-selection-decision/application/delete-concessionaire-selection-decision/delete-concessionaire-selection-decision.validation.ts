import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const deleteConcessionaireSelectionDecisionSchema = z.object({
    concessionaireSelectionDecisionId: uuIdSchema,
});

export type DeleteConcessionaireSelectionDecisionFormInput = z.input<
    typeof deleteConcessionaireSelectionDecisionSchema
>;
