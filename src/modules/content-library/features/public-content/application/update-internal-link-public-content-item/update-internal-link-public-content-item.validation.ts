import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import {
    checkboxBooleanSchema,
    formStringSchema,
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { PublicContentItemNameMaxLength } from "../../domain/public-content-item";

export const updateInternalLinkPublicContentItemSchema = z.object({
    publicContentItemId: formStringSchema.pipe(uuIdSchema),
    name: requiredStringSchema.pipe(
        maxLengthStringSchema(PublicContentItemNameMaxLength),
    ),
    targetType: z.enum(["folder", "file"], {
        error: str.core.validation.invalid,
    }),
    targetId: formStringSchema.pipe(uuIdSchema),
    isPublic: checkboxBooleanSchema,
});

export type UpdateInternalLinkPublicContentItemFormInput = z.input<
    typeof updateInternalLinkPublicContentItemSchema
>;
export type UpdateInternalLinkPublicContentItemInput = z.output<
    typeof updateInternalLinkPublicContentItemSchema
>;
