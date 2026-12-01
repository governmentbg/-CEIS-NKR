import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const exportConcessionPublicationPdfSchema = z.object({
    concessionPublicationId: uuIdSchema,
});

export type ExportConcessionPublicationPdfInput = z.input<
    typeof exportConcessionPublicationPdfSchema
>;
