import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const deleteProcedureOpeningNoticeSchema = z.object({
    procedureId: uuIdSchema,
});

export type DeleteProcedureOpeningNoticeInput = z.input<
    typeof deleteProcedureOpeningNoticeSchema
>;
