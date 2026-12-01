import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const deleteFileEntrySchema = z.object({
    concedentOrganizationId: uuIdSchema.nullable(),
    fileEntryId: uuIdSchema,
});

export type DeleteFileEntryFormInput = z.input<typeof deleteFileEntrySchema>;
export type DeleteFileEntryInput = z.output<typeof deleteFileEntrySchema>;
