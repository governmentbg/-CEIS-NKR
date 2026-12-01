import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const getFileDownloadUrlSchema = z.object({
    concedentOrganizationId: uuIdSchema.nullable(),
    fileEntryId: uuIdSchema,
});

export type GetFileDownloadUrlFormInput = z.input<
    typeof getFileDownloadUrlSchema
>;
export type GetFileDownloadUrlInput = z.output<typeof getFileDownloadUrlSchema>;
