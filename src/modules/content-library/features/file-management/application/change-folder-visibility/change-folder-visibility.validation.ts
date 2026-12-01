import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const changeFolderVisibilitySchema = z.object({
    concedentOrganizationId: uuIdSchema.nullable(),
    folderId: uuIdSchema,
    isPublic: z.boolean(),
});

export type ChangeFolderVisibilityFormInput = z.input<
    typeof changeFolderVisibilitySchema
>;
export type ChangeFolderVisibilityInput = z.output<
    typeof changeFolderVisibilitySchema
>;
