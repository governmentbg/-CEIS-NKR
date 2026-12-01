import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import { uuIdSchema } from "@/building-blocks/application/validation";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";

export const createConcessionaireSelectionDecisionSchema = z.object({
    procedureId: uuIdSchema,
    kind: z.enum(ConcessionaireSelectionDecisionKind, {
        error: str.core.validation.invalid,
    }),
});

export type CreateConcessionaireSelectionDecisionFormInput = z.input<
    typeof createConcessionaireSelectionDecisionSchema
>;
export type CreateConcessionaireSelectionDecisionInput = z.output<
    typeof createConcessionaireSelectionDecisionSchema
>;
