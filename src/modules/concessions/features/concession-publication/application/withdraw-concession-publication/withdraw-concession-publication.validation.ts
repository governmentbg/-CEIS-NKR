import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const withdrawConcessionPublicationSchema = z.object({
    concessionPublicationId: uuIdSchema,
});

export type WithdrawConcessionPublicationInput = z.input<
    typeof withdrawConcessionPublicationSchema
>;
