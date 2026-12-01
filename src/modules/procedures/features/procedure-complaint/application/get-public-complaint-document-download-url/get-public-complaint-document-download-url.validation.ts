import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const getPublicComplaintDocumentDownloadUrlSchema = z.object({
    procedureComplaintId: uuIdSchema,
});

export type GetPublicComplaintDocumentDownloadUrlInput = z.output<
    typeof getPublicComplaintDocumentDownloadUrlSchema
>;
