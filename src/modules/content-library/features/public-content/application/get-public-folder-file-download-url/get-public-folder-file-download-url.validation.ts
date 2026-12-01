import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const getPublicFolderFileDownloadUrlSchema = z.object({
    documentId: uuIdSchema,
    folderId: uuIdSchema,
    publicContentItemId: uuIdSchema,
});

export type GetPublicFolderFileDownloadUrlFormInput = z.input<
    typeof getPublicFolderFileDownloadUrlSchema
>;
export type GetPublicFolderFileDownloadUrlInput = z.output<
    typeof getPublicFolderFileDownloadUrlSchema
>;
