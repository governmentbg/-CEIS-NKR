import sanitizeHtml from "sanitize-html";

// Guarantees at least one space between adjacent tags before stripping, so
// two block elements serialized without whitespace between them (e.g.
// "<p>One</p><p>Two</p>") don't glue into a single unsearchable token
// ("OneTwo") once their tags are removed.
function insertSpaceBetweenAdjacentTags(html: string): string {
    return html.replaceAll(/<br\b[^>]*>/gi, " ").replaceAll(/>\s*</g, "> <");
}

// sanitize-html re-escapes `&`, `<`, `>` in its text output (it's designed to
// produce text safe to re-embed as HTML), so a decoded plain-text result
// still needs these three decoded explicitly. `&amp;` is decoded last so a
// literal "&lt;"-like string doesn't get double-decoded into "<".
function decodeRemainingHtmlEntities(text: string): string {
    return text
        .replaceAll("&lt;", "<")
        .replaceAll("&gt;", ">")
        .replaceAll("&amp;", "&");
}

// Derives the searchable/displayable plain text behind a news article's
// sanitized `htmlContent`: strips every tag (decoding entities as it goes)
// and collapses the remaining whitespace. Recomputed on every save (see
// NewsArticle.updateContent) so it always matches the current content.
export function extractNewsArticlePlainText(html: string): string {
    const text = sanitizeHtml(insertSpaceBetweenAdjacentTags(html), {
        allowedTags: [],
        allowedAttributes: {},
    });
    return decodeRemainingHtmlEntities(text).replaceAll(/\s+/g, " ").trim();
}
