import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";
import { complaintDocumentField } from "../../domain/complaint-document";

// The accompanying documents and the decisions and rulings are collections,
// so a download of one of them names its document id as well; the complaint
// PDF needs no id.
export const getComplaintDocumentDownloadUrlSchema = z.object({
    procedureComplaintId: uuIdSchema,
    documentField: z.enum(complaintDocumentField),
    documentId: uuIdSchema.optional(),
});

export type GetComplaintDocumentDownloadUrlFormInput = z.input<
    typeof getComplaintDocumentDownloadUrlSchema
>;
export type GetComplaintDocumentDownloadUrlInput = z.output<
    typeof getComplaintDocumentDownloadUrlSchema
>;
