import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const exportConcessionExecutionInfoPdfSchema = z.object({
    executionInfoId: uuIdSchema,
});

export type ExportConcessionExecutionInfoPdfInput = z.input<
    typeof exportConcessionExecutionInfoPdfSchema
>;
