import { z } from "zod";
import {
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { FileEntryNameMaxLength } from "../../domain/file-entry";

export const createFileEntrySchema = z.object({
    concedentOrganizationId: uuIdSchema.nullable(),
    documentId: uuIdSchema,
    name: requiredStringSchema.pipe(
        maxLengthStringSchema(FileEntryNameMaxLength),
    ),
    parentFolderId: uuIdSchema,
});

export type CreateFileEntryFormInput = z.input<typeof createFileEntrySchema>;
export type CreateFileEntryInput = z.output<typeof createFileEntrySchema>;
