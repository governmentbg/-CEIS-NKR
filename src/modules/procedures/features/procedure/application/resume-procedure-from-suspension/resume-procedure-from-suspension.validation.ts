import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const resumeProcedureFromSuspensionSchema = z.object({
    procedureId: uuIdSchema,
});

export type ResumeProcedureFromSuspensionFormInput = z.input<
    typeof resumeProcedureFromSuspensionSchema
>;
