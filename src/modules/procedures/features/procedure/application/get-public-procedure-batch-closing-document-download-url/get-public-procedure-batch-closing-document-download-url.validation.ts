import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const getPublicProcedureBatchClosingDocumentDownloadUrlSchema = z.object(
    {
        procedureBatchId: uuIdSchema,
    },
);

export type GetPublicProcedureBatchClosingDocumentDownloadUrlInput = z.output<
    typeof getPublicProcedureBatchClosingDocumentDownloadUrlSchema
>;
