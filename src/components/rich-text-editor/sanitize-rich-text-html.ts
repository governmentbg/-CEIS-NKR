import sanitizeHtml from "sanitize-html";

export const richTextColorPattern =
    /^(#[0-9a-fA-F]{3,8}|rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\))$/;
export const richTextFontFamilyPattern = /^[a-zA-Z0-9\s,'"-]+$/;
export const richTextFontSizePattern = /^\d+(\.\d+)?(px|em|rem|%)$/;
export const richTextAlignPattern = /^(left|right|center|justify)$/;

// Mirrors the tags/marks the base `createRichTextEditorExtensions` set (no
// `extraExtensions`) can produce, so persisted content can never carry more
// than the shared editor itself is able to author. Exported so a consumer
// layering its own `extraExtensions` (e.g. content-library's
// image/file-attachment/embed nodes) can extend this instead of
// re-declaring the base allowlist and risking drift from it.
export const richTextHtmlSanitizeOptions = {
    allowedTags: [
        "p",
        "h2",
        "h3",
        "strong",
        "em",
        "u",
        "s",
        "ul",
        "ol",
        "li",
        "blockquote",
        "pre",
        "code",
        "hr",
        "br",
        "a",
        "table",
        "thead",
        "tbody",
        "tr",
        "th",
        "td",
        "span",
        "mark",
    ],
    allowedAttributes: {
        a: ["href", "target", "rel"],
        p: ["style"],
        h2: ["style"],
        h3: ["style"],
        td: ["style", "colspan", "rowspan"],
        th: ["style", "colspan", "rowspan"],
        span: ["style"],
        mark: ["style", "data-color"],
    },
    allowedStyles: {
        "*": {
            "text-align": [richTextAlignPattern],
        },
        span: {
            color: [richTextColorPattern],
            "font-family": [richTextFontFamilyPattern],
            "font-size": [richTextFontSizePattern],
        },
        td: {
            "background-color": [richTextColorPattern],
        },
        th: {
            "background-color": [richTextColorPattern],
        },
        mark: {
            "background-color": [richTextColorPattern],
            // Tiptap's Highlight extension always pairs background-color
            // with a literal `color: inherit` reset so highlighted text
            // isn't overridden by the <mark> tag's own UA-stylesheet color.
            color: [/^inherit$/],
        },
    },
    allowedSchemes: ["http", "https", "mailto"],
} satisfies sanitizeHtml.IOptions;

export function sanitizeRichTextHtml(html: string): string {
    return sanitizeHtml(html, richTextHtmlSanitizeOptions);
}
