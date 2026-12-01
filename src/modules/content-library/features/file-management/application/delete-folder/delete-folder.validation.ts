import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const deleteFolderSchema = z.object({
    concedentOrganizationId: uuIdSchema.nullable(),
    folderId: uuIdSchema,
});

export type DeleteFolderFormInput = z.input<typeof deleteFolderSchema>;
export type DeleteFolderInput = z.output<typeof deleteFolderSchema>;
