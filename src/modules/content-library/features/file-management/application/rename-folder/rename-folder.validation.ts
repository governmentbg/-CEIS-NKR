import { z } from "zod";
import {
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { FolderNameMaxLength } from "../../domain/folder";

export const renameFolderSchema = z.object({
    concedentOrganizationId: uuIdSchema.nullable(),
    folderId: uuIdSchema,
    name: requiredStringSchema.pipe(maxLengthStringSchema(FolderNameMaxLength)),
});

export type RenameFolderFormInput = z.input<typeof renameFolderSchema>;
export type RenameFolderInput = z.output<typeof renameFolderSchema>;
