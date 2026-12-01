import sanitizeHtml from "sanitize-html";
import { richTextHtmlSanitizeOptions } from "@/components/rich-text-editor/sanitize-rich-text-html";

// Narrower than the shared editor's allowlist: the PDF renders everything in PT
// Serif, the only registered family, and has no monospace font with Cyrillic
// glyphs, so font families and code formatting are stripped even when pasted.
const preliminaryControlHtmlSanitizeOptions = {
    ...richTextHtmlSanitizeOptions,
    allowedTags: richTextHtmlSanitizeOptions.allowedTags.filter(
        (tag) => tag !== "pre" && tag !== "code",
    ),
    allowedStyles: {
        ...richTextHtmlSanitizeOptions.allowedStyles,
        span: {
            color: richTextHtmlSanitizeOptions.allowedStyles.span.color,
            "font-size":
                richTextHtmlSanitizeOptions.allowedStyles.span["font-size"],
        },
    },
} satisfies sanitizeHtml.IOptions;

export function sanitizePreliminaryControlHtml(html: string): string {
    return sanitizeHtml(html, preliminaryControlHtmlSanitizeOptions);
}
