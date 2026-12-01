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

export const createInternalLinkPublicContentItemSchema = z.object({
    name: requiredStringSchema.pipe(
        maxLengthStringSchema(PublicContentItemNameMaxLength),
    ),
    targetType: z.enum(["folder", "file"], {
        error: str.core.validation.invalid,
    }),
    targetId: formStringSchema.pipe(uuIdSchema),
    isPublic: checkboxBooleanSchema,
});

export type CreateInternalLinkPublicContentItemFormInput = z.input<
    typeof createInternalLinkPublicContentItemSchema
>;
export type CreateInternalLinkPublicContentItemInput = z.output<
    typeof createInternalLinkPublicContentItemSchema
>;
