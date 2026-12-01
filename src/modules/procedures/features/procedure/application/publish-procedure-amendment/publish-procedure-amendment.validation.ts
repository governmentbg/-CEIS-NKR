import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const publishProcedureAmendmentSchema = z.object({
    procedureId: uuIdSchema,
});

export type PublishProcedureAmendmentInput = z.input<
    typeof publishProcedureAmendmentSchema
>;
