import sanitizeHtml from "sanitize-html";
import {
    fileAttachmentSanitizeOptions,
    imageSanitizeOptions,
} from "@/components/rich-text-editor/sanitize-rich-text-extra-extensions";
import { richTextHtmlSanitizeOptions } from "@/components/rich-text-editor/sanitize-rich-text-html";

// Layers the news article's own content nodes onto the shared
// `richTextHtmlSanitizeOptions` base: `Image` and `FileAttachment` are
// shared rich-text-editor extensions sanitized via their own shared
// allowlists. The toolbar and this allowlist must change together: any new
// toolbar feature that emits a tag, attribute, or inline style property not
// listed here will silently disappear from the saved content.
export function sanitizeNewsArticleHtml(html: string): string {
    return sanitizeHtml(html, {
        ...richTextHtmlSanitizeOptions,
        allowedTags: [
            ...richTextHtmlSanitizeOptions.allowedTags,
            ...imageSanitizeOptions.allowedTags,
            ...fileAttachmentSanitizeOptions.allowedTags,
        ],
        allowedAttributes: {
            ...richTextHtmlSanitizeOptions.allowedAttributes,
            ...imageSanitizeOptions.allowedAttributes,
            ...fileAttachmentSanitizeOptions.allowedAttributes,
        },
    });
}
