import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";
import { ProcedurePublicationDocumentVariant } from "../../domain/procedure-publication-document-variant";

export const exportProcedurePublicationPdfSchema = z.object({
    procedurePublicationId: uuIdSchema,
    variant: z
        .enum(ProcedurePublicationDocumentVariant)
        .default(ProcedurePublicationDocumentVariant.Notice),
});

export type ExportProcedurePublicationPdfInput = z.input<
    typeof exportProcedurePublicationPdfSchema
>;
