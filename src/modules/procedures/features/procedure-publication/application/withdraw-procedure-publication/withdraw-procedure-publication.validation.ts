import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const withdrawProcedurePublicationSchema = z.object({
    procedurePublicationId: uuIdSchema,
});

export type WithdrawProcedurePublicationInput = z.input<
    typeof withdrawProcedurePublicationSchema
>;
