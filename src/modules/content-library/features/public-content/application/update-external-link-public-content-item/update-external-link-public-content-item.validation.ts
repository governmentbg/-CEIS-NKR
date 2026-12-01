import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import {
    checkboxBooleanSchema,
    formStringSchema,
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { websiteUrlRegex } from "@/building-blocks/domain/validation";
import { PublicContentItemNameMaxLength } from "../../domain/public-content-item";

export const updateExternalLinkPublicContentItemSchema = z.object({
    publicContentItemId: formStringSchema.pipe(uuIdSchema),
    name: requiredStringSchema.pipe(
        maxLengthStringSchema(PublicContentItemNameMaxLength),
    ),
    externalUrl: requiredStringSchema.pipe(
        z.string().regex(websiteUrlRegex, {
            error: str.core.validation.invalidUrl,
        }),
    ),
    isPublic: checkboxBooleanSchema,
});

export type UpdateExternalLinkPublicContentItemFormInput = z.input<
    typeof updateExternalLinkPublicContentItemSchema
>;
export type UpdateExternalLinkPublicContentItemInput = z.output<
    typeof updateExternalLinkPublicContentItemSchema
>;
