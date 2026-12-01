import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import {
    checkboxBooleanSchema,
    maxLengthStringSchema,
    requiredStringSchema,
} from "@/building-blocks/application/validation";
import { websiteUrlRegex } from "@/building-blocks/domain/validation";
import { PublicContentItemNameMaxLength } from "../../domain/public-content-item";

export const createExternalLinkPublicContentItemSchema = z.object({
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

export type CreateExternalLinkPublicContentItemFormInput = z.input<
    typeof createExternalLinkPublicContentItemSchema
>;
export type CreateExternalLinkPublicContentItemInput = z.output<
    typeof createExternalLinkPublicContentItemSchema
>;
