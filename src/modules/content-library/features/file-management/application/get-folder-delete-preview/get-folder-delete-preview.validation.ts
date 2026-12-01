import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const getFolderDeletePreviewSchema = z.object({
    concedentOrganizationId: uuIdSchema.nullable(),
    folderId: uuIdSchema,
});

export type GetFolderDeletePreviewFormInput = z.input<
    typeof getFolderDeletePreviewSchema
>;
export type GetFolderDeletePreviewInput = z.output<
    typeof getFolderDeletePreviewSchema
>;
