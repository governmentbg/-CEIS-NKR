import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const updatePublicContentItemVisibilitySchema = z.object({
    publicContentItemId: uuIdSchema,
    isPublic: z.boolean(),
});

export type UpdatePublicContentItemVisibilityFormInput = z.input<
    typeof updatePublicContentItemVisibilitySchema
>;
export type UpdatePublicContentItemVisibilityInput = z.output<
    typeof updatePublicContentItemVisibilitySchema
>;
