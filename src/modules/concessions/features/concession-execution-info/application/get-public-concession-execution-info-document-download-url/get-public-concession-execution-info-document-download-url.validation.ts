import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const getPublicConcessionExecutionInfoDocumentDownloadUrlSchema =
    z.object({
        executionInfoId: uuIdSchema,
    });

export type GetPublicConcessionExecutionInfoDocumentDownloadUrlInput = z.output<
    typeof getPublicConcessionExecutionInfoDocumentDownloadUrlSchema
>;
