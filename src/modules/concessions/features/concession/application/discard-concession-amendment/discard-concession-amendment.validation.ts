import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const discardConcessionAmendmentSchema = z.object({
    amendmentId: uuIdSchema,
});

export type DiscardConcessionAmendmentInput = z.input<
    typeof discardConcessionAmendmentSchema
>;
