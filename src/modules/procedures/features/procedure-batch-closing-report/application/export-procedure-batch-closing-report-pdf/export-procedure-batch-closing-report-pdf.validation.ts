import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const exportProcedureBatchClosingReportPdfSchema = z.object({
    procedureId: uuIdSchema,
});

export type ExportProcedureBatchClosingReportPdfFormInput = z.input<
    typeof exportProcedureBatchClosingReportPdfSchema
>;
