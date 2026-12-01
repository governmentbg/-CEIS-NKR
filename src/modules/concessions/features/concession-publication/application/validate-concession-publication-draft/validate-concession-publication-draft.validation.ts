import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const validateConcessionPublicationDraftSchema = z.object({
    concessionPublicationId: uuIdSchema,
});

export type ValidateConcessionPublicationDraftInput = z.input<
    typeof validateConcessionPublicationDraftSchema
>;
