import { z } from "zod";
import { str } from "@/building-blocks/application/localization";
import {
    checkboxBooleanSchema,
    formStringSchema,
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import {
    NewsArticleHtmlContentMaxLength,
    NewsArticleTitleMaxLength,
} from "../../domain/news-article";
import { sanitizeNewsArticleHtml } from "../sanitize-news-article-html";

export const completeNewsArticleDraftSchema = z.object({
    id: uuIdSchema,
    title: requiredStringSchema.pipe(
        maxLengthStringSchema(NewsArticleTitleMaxLength),
    ),
    htmlContent: formStringSchema
        .transform((value) => sanitizeNewsArticleHtml(value))
        .pipe(
            z
                .string()
                .trim()
                .min(1, { error: str.core.validation.required })
                .max(NewsArticleHtmlContentMaxLength, {
                    error: `${str.core.validation.maxLength}|max:${NewsArticleHtmlContentMaxLength}`,
                }),
        ),
    isPublic: checkboxBooleanSchema,
    thumbnailImageId: uuIdSchema.nullable(),
});

export type CompleteNewsArticleDraftFormInput = z.input<
    typeof completeNewsArticleDraftSchema
>;
export type CompleteNewsArticleDraftInput = z.output<
    typeof completeNewsArticleDraftSchema
>;
