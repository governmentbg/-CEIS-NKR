import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const getPublicComplaintDecisionDocumentDownloadUrlSchema = z.object({
    decisionId: uuIdSchema,
});

export type GetPublicComplaintDecisionDocumentDownloadUrlInput = z.output<
    typeof getPublicComplaintDecisionDocumentDownloadUrlSchema
>;
