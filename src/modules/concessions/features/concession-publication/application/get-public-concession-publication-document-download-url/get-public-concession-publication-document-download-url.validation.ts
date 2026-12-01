import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const getPublicConcessionPublicationDocumentDownloadUrlSchema = z.object(
    {
        concessionPublicationId: uuIdSchema,
    },
);

export type GetPublicConcessionPublicationDocumentDownloadUrlInput = z.output<
    typeof getPublicConcessionPublicationDocumentDownloadUrlSchema
>;
