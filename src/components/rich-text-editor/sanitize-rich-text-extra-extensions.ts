import type sanitizeHtml from "sanitize-html";
import {
    buildExternalEmbedSrc,
    externalEmbedIframeAttributes,
    externalEmbedProviders,
    isExternalEmbedProviderKey,
} from "@/building-blocks/domain/external-embed";

// Mirrors what `Image` (@tiptap/extension-image) can produce. Spread into a
// module's own sanitize-html options wherever it adds `Image` to its
// extension set alongside the shared rich-text-editor base.
export const imageSanitizeOptions = {
    allowedTags: ["img"],
    allowedAttributes: {
        img: ["src", "alt", "width", "height"],
    },
} satisfies sanitizeHtml.IOptions;

// Mirrors what `FileAttachment` (./file-attachment-extension) can produce.
// The extension's `resolveDownloadHref` option only affects how the editor
// renders the node in the browser, not the HTML it serializes, so this
// allowlist needs no per-module configuration.
export const fileAttachmentSanitizeOptions = {
    allowedTags: ["nkr-file-attachment"],
    allowedAttributes: {
        "nkr-file-attachment": [
            "data-document-id",
            "data-file-name",
            "data-content-type",
            "data-size",
        ],
    },
} satisfies sanitizeHtml.IOptions;

// Mirrors what `ExternalEmbed` (./external-embed-extension) can produce.
export const externalEmbedSanitizeOptions = {
    allowedTags: ["iframe"],
    allowedAttributes: {
        iframe: [
            "src",
            "width",
            "height",
            "allow",
            "allowfullscreen",
            "frameborder",
            "referrerpolicy",
            "sandbox",
            "title",
            "data-nkr-embed-provider",
            "data-nkr-embed-id",
        ],
    },
    // Defense in depth beyond `transformExternalEmbedIframeAttribs`: even if
    // that rebuild had a bug, the resulting `src` must still be same-origin
    // or point at one of the registered external embed providers' hosts.
    allowedIframeHostnames: Object.values(externalEmbedProviders).map(
        (provider) => provider.hostname,
    ),
    allowIframeRelativeUrls: true,
    allowedSchemesByTag: { iframe: ["https"] },
} satisfies sanitizeHtml.IOptions;

// The server never trusts a submitted iframe's attributes directly: every
// security- or behavior-relevant attribute (`src`, `sandbox`, `allow`,
// `referrerpolicy`, `frameborder`, `allowfullscreen`, `width`, `height`,
// `title`) is discarded and rebuilt from the trusted provider registry and
// the fixed `externalEmbedIframeAttributes`, using the same
// `data-nkr-embed-provider`/`data-nkr-embed-id` pair the extension itself
// reads from. A submitted `sandbox`/`allow`/`referrerpolicy` is never
// preserved, even in part — that would let a payload built by hand (rather
// than through the editor) grant an embedded page capabilities or a referrer
// policy no provider is configured for. Returns null when the attributes
// don't identify an external embed, so a module combining `ExternalEmbed`
// with another iframe-producing extension can fall back to its own handling
// before giving up.
export function transformExternalEmbedIframeAttribs(
    attribs: sanitizeHtml.Attributes,
): sanitizeHtml.Attributes | null {
    const provider = attribs["data-nkr-embed-provider"];
    const embedId = attribs["data-nkr-embed-id"];
    if (!provider || !embedId || !isExternalEmbedProviderKey(provider)) {
        return null;
    }
    const src = buildExternalEmbedSrc(provider, embedId);
    if (!src) {
        return null;
    }
    const config = externalEmbedProviders[provider];
    return {
        "data-nkr-embed-provider": provider,
        "data-nkr-embed-id": embedId,
        ...externalEmbedIframeAttributes,
        width: config.width,
        height: config.height,
        allow: config.allow,
        sandbox: config.sandbox,
        title: config.title,
        src,
    };
}

// A ready-to-use `transformTags.iframe` handler for a module using
// `ExternalEmbed` with no other iframe-producing extension.
export function transformExternalEmbedIframe(
    _tagName: string,
    attribs: sanitizeHtml.Attributes,
): sanitizeHtml.Tag {
    return {
        tagName: "iframe",
        attribs: transformExternalEmbedIframeAttribs(attribs) ?? { src: "" },
    };
}

// Drops any iframe left with no `src` after transformation — what keeps the
// allowed `iframe` tag from reopening arbitrary iframe embedding when an
// iframe carries neither a recognized external embed nor (for a module
// combining its own iframe node) a recognized fallback identifier.
export function isEmptyIframe(frame: sanitizeHtml.IFrame): boolean {
    return frame.tag === "iframe" && !frame.attribs.src;
}
