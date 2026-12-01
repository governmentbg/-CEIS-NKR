import { z } from "zod";
import { str } from "@/building-blocks/application/localization";
import { formStringSchema } from "@/building-blocks/application/validation";
import { sanitizeRichTextHtml } from "@/components/rich-text-editor/sanitize-rich-text-html";
import { SystemPageHtmlContentMaxLength } from "../../domain/system-page";
import { SystemPageType } from "../../domain/system-page-type";

export const updateSystemPageSchema = z.object({
    type: z.enum(SystemPageType, {
        error: str.systemPages.validation.invalidType,
    }),
    htmlContent: formStringSchema
        .transform((value) => sanitizeRichTextHtml(value))
        .pipe(
            z
                .string()
                .trim()
                .min(1, { error: str.core.validation.required })
                .max(SystemPageHtmlContentMaxLength, {
                    error: `${str.core.validation.maxLength}|max:${SystemPageHtmlContentMaxLength}`,
                }),
        ),
});

export type UpdateSystemPageFormInput = z.input<typeof updateSystemPageSchema>;
export type UpdateSystemPageInput = z.output<typeof updateSystemPageSchema>;
