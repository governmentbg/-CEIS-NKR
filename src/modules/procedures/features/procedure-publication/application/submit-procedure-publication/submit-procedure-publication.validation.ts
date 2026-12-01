import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const submitProcedurePublicationSchema = z.object({
    procedurePublicationId: uuIdSchema,
});

export type SubmitProcedurePublicationInput = z.input<
    typeof submitProcedurePublicationSchema
>;
