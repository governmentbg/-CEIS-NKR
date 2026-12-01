import sanitizeHtml from "sanitize-html";
import {
    externalEmbedSanitizeOptions,
    fileAttachmentSanitizeOptions,
    imageSanitizeOptions,
    isEmptyIframe,
    transformExternalEmbedIframe,
} from "@/components/rich-text-editor/sanitize-rich-text-extra-extensions";
import { richTextHtmlSanitizeOptions } from "@/components/rich-text-editor/sanitize-rich-text-html";

// Layers content-library's own page content nodes onto the shared
// `richTextHtmlSanitizeOptions` base: `Image`, `FileAttachment`, and
// `ExternalEmbed` are shared rich-text-editor extensions sanitized via their
// own shared allowlists. The toolbar and this allowlist must change together:
// any new toolbar feature that emits a tag, attribute, or inline style property
// not listed here will silently disappear from the saved content.
export function sanitizeContentPageHtml(html: string): string {
    return sanitizeHtml(html, {
        ...richTextHtmlSanitizeOptions,
        allowedTags: [
            ...richTextHtmlSanitizeOptions.allowedTags,
            ...imageSanitizeOptions.allowedTags,
            ...fileAttachmentSanitizeOptions.allowedTags,
            ...externalEmbedSanitizeOptions.allowedTags,
        ],
        allowedAttributes: {
            ...richTextHtmlSanitizeOptions.allowedAttributes,
            ...imageSanitizeOptions.allowedAttributes,
            ...fileAttachmentSanitizeOptions.allowedAttributes,
            li: ["style"],
            iframe: externalEmbedSanitizeOptions.allowedAttributes.iframe,
        },
        allowedIframeHostnames:
            externalEmbedSanitizeOptions.allowedIframeHostnames,
        allowIframeRelativeUrls:
            externalEmbedSanitizeOptions.allowIframeRelativeUrls,
        allowedSchemesByTag: externalEmbedSanitizeOptions.allowedSchemesByTag,
        transformTags: {
            iframe: transformExternalEmbedIframe,
        },
        exclusiveFilter: isEmptyIframe,
    });
}
