import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import {
    checkboxBooleanSchema,
    formStringSchema,
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { ContentPageHtmlMaxLength } from "../../domain/content-page";
import { PublicContentItemNameMaxLength } from "../../domain/public-content-item";
import { sanitizeContentPageHtml } from "../sanitize-content-page-html";

export const updatePagePublicContentItemSchema = z.object({
    publicContentItemId: formStringSchema.pipe(uuIdSchema),
    name: requiredStringSchema.pipe(
        maxLengthStringSchema(PublicContentItemNameMaxLength),
    ),
    htmlContent: formStringSchema
        .transform((value) => sanitizeContentPageHtml(value))
        .pipe(
            z
                .string()
                .trim()
                .max(ContentPageHtmlMaxLength, {
                    error: `${str.core.validation.maxLength}|max:${ContentPageHtmlMaxLength}`,
                }),
        ),
    isPublic: checkboxBooleanSchema,
});

export type UpdatePagePublicContentItemFormInput = z.input<
    typeof updatePagePublicContentItemSchema
>;
export type UpdatePagePublicContentItemInput = z.output<
    typeof updatePagePublicContentItemSchema
>;
