import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const discardProcedureAmendmentSchema = z.object({
    amendmentId: uuIdSchema,
});

export type DiscardProcedureAmendmentInput = z.input<
    typeof discardProcedureAmendmentSchema
>;
