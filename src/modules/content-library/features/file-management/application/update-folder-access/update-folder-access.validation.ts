import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const updateFolderAccessSchema = z.object({
    folderId: uuIdSchema,
    organizationIds: z.array(uuIdSchema),
});

export type UpdateFolderAccessFormInput = z.input<
    typeof updateFolderAccessSchema
>;
export type UpdateFolderAccessInput = z.output<typeof updateFolderAccessSchema>;
