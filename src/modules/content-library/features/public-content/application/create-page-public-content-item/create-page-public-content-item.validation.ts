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
import { PublicContentItemType } from "../../domain/public-content-item-type";
import { sanitizeContentPageHtml } from "../sanitize-content-page-html";

export const createPagePublicContentItemSchema = z.object({
    type: z.enum([
        PublicContentItemType.Page,
        PublicContentItemType.ReferencePage,
    ]),
    name: requiredStringSchema.pipe(
        maxLengthStringSchema(PublicContentItemNameMaxLength),
    ),
    pageId: formStringSchema.pipe(uuIdSchema),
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

export type CreatePagePublicContentItemFormInput = z.input<
    typeof createPagePublicContentItemSchema
>;
export type CreatePagePublicContentItemInput = z.output<
    typeof createPagePublicContentItemSchema
>;
