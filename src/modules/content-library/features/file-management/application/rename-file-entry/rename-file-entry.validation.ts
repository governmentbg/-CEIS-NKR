import { z } from "zod";
import {
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { FileEntryNameMaxLength } from "../../domain/file-entry";

export const renameFileEntrySchema = z.object({
    concedentOrganizationId: uuIdSchema.nullable(),
    fileEntryId: uuIdSchema,
    name: requiredStringSchema.pipe(
        maxLengthStringSchema(FileEntryNameMaxLength),
    ),
});

export type RenameFileEntryFormInput = z.input<typeof renameFileEntrySchema>;
export type RenameFileEntryInput = z.output<typeof renameFileEntrySchema>;
