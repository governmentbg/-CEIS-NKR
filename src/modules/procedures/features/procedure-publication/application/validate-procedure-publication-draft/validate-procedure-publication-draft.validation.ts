import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const validateProcedurePublicationDraftSchema = z.object({
    procedurePublicationId: uuIdSchema,
});

export type ValidateProcedurePublicationDraftInput = z.input<
    typeof validateProcedurePublicationDraftSchema
>;
