import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const changeFileVisibilitySchema = z.object({
    concedentOrganizationId: uuIdSchema.nullable(),
    fileEntryId: uuIdSchema,
    isPublic: z.boolean(),
});

export type ChangeFileVisibilityFormInput = z.input<
    typeof changeFileVisibilitySchema
>;
export type ChangeFileVisibilityInput = z.output<
    typeof changeFileVisibilitySchema
>;
