import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const exportConcessionAmendmentComparisonPdfSchema = z.object({
    concessionId: uuIdSchema,
});

export type ExportConcessionAmendmentComparisonPdfInput = z.input<
    typeof exportConcessionAmendmentComparisonPdfSchema
>;
