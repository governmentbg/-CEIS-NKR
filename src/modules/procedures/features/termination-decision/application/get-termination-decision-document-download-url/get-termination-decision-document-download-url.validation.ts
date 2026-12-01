import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const getTerminationDecisionDocumentDownloadUrlSchema = z.object({
    terminationDecisionDocumentId: uuIdSchema,
});

export type GetTerminationDecisionDocumentDownloadUrlFormInput = z.input<
    typeof getTerminationDecisionDocumentDownloadUrlSchema
>;
