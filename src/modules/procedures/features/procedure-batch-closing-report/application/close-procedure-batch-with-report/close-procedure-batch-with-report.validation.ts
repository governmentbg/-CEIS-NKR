import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const closeProcedureBatchWithReportSchema = z.object({
    procedureId: uuIdSchema,
});

export type CloseProcedureBatchWithReportFormInput = z.input<
    typeof closeProcedureBatchWithReportSchema
>;
