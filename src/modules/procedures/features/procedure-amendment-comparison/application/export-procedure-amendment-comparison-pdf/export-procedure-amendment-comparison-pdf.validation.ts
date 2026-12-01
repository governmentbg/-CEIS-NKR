import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const exportProcedureAmendmentComparisonPdfSchema = z.object({
    procedureId: uuIdSchema,
});

export type ExportProcedureAmendmentComparisonPdfInput = z.input<
    typeof exportProcedureAmendmentComparisonPdfSchema
>;
