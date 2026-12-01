import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";
import { ProcedurePublicationDocumentVariant } from "../../domain/procedure-publication-document-variant";

export const getPublicPublicationDocumentDownloadUrlSchema = z.object({
    procedurePublicationId: uuIdSchema,
    variant: z
        .enum(ProcedurePublicationDocumentVariant)
        .default(ProcedurePublicationDocumentVariant.Notice),
});

export type GetPublicPublicationDocumentDownloadUrlInput = z.output<
    typeof getPublicPublicationDocumentDownloadUrlSchema
>;
