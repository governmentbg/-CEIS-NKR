export type ExternalEmbedProviderKey = "youtube" | "nkrSpravki" | "nkrMetabase";

export type ExternalEmbedProvider = {
    readonly hostname: string;
    readonly idPattern: RegExp;
    readonly buildSrc: (id: string) => string;
    readonly extractId: (url: URL) => string | null;
    readonly allow: string;
    readonly sandbox: string;
    readonly title: string;
    readonly width: string;
    readonly height: string;
    // Whether the editor's live embed view should span its container's full
    // width instead of the default article-sized cap — a full-page data
    // dashboard needs the room a video embed doesn't.
    readonly fillWidth: boolean;
};

function extractYoutubeId(url: URL): string | null {
    const host = url.hostname.replace(/^www\./, "");

    if (host === "youtu.be") {
        return url.pathname.slice(1) || null;
    }

    if (
        host === "youtube.com" ||
        host === "m.youtube.com" ||
        host === "youtube-nocookie.com"
    ) {
        if (url.pathname === "/watch") {
            return url.searchParams.get("v");
        }
        if (url.pathname.startsWith("/embed/")) {
            return url.pathname.slice("/embed/".length);
        }
        if (url.pathname.startsWith("/shorts/")) {
            return url.pathname.slice("/shorts/".length);
        }
    }

    return null;
}

const metabasePublicIdPattern =
    /^(dashboard|question)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Only a Metabase instance's `/public/` share links work unauthenticated —
// the only kind a public registry visitor could ever render — so a private
// `/dashboard/:id-:slug` or `/question/:id-:slug` link (which requires a
// signed-in Metabase session) is deliberately left unrecognized rather than
// embedded broken.
function extractMetabasePublicId(url: URL, hostname: string): string | null {
    const host = url.hostname.replace(/^www\./, "");
    if (host !== hostname) {
        return null;
    }

    const match = url.pathname.match(/^\/public\/(dashboard|question)\/(.+)$/);
    return match ? `${match[1]}/${match[2]}` : null;
}

// allow-same-origin is required alongside allow-scripts, or the YouTube
// player's own same-origin checks fail and it renders a black frame.
const defaultEmbedSandbox =
    "allow-scripts allow-same-origin allow-popups allow-presentation";

// Metabase dashboards need allow-forms for their filter widgets,
// allow-downloads for exporting results, and allow-popups-to-escape-sandbox
// so links they open in a new tab don't inherit the iframe's sandbox; all
// are granted only to the trusted Metabase hosts.
const metabaseEmbedSandbox = `${defaultEmbedSandbox} allow-forms allow-downloads allow-popups-to-escape-sandbox`;

function metabaseProvider(
    hostname: string,
    title: string,
): ExternalEmbedProvider {
    return {
        hostname,
        idPattern: metabasePublicIdPattern,
        buildSrc: (id) => `https://${hostname}/public/${id}`,
        extractId: (url) => extractMetabasePublicId(url, hostname),
        allow: "",
        sandbox: metabaseEmbedSandbox,
        title,
        width: "800",
        height: "600",
        fillWidth: true,
    };
}

// Adding a new external embed provider (e.g. a second video host, a map
// provider) means adding one entry here — any rich text editor's paste-a-URL
// flow, its Tiptap node, and a consumer's HTML sanitizer rebuilding trusted
// src values all read from this registry instead of special-casing a
// provider name. The one thing that must still be updated by hand alongside
// a new entry is next.config.ts's CSP `frame-src`, deliberately kept as an
// explicit, reviewable line rather than generated from application code.
export const externalEmbedProviders: Record<
    ExternalEmbedProviderKey,
    ExternalEmbedProvider
> = {
    youtube: {
        hostname: "www.youtube-nocookie.com",
        idPattern: /^[A-Za-z0-9_-]{11}$/,
        buildSrc: (id) => `https://www.youtube-nocookie.com/embed/${id}`,
        extractId: extractYoutubeId,
        allow: "accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share",
        sandbox: defaultEmbedSandbox,
        title: "YouTube video player",
        width: "560",
        height: "315",
        fillWidth: false,
    },
    nkrSpravki: metabaseProvider(
        "nkrspravki.government.bg",
        "NKR Spravki embedded content",
    ),
    nkrMetabase: metabaseProvider(
        "nkr-metabase.uslugi.io",
        "NKR Metabase embedded content",
    ),
};

// Fixed security-relevant iframe attributes shared by every external embed
// — set here once so the Tiptap node (client-side
// render) and sanitizer (server-side rebuild) can't drift apart.
export const externalEmbedIframeAttributes = {
    frameborder: "0",
    allowfullscreen: "true",
    referrerpolicy: "strict-origin-when-cross-origin",
} as const;

export function isExternalEmbedProviderKey(
    value: string,
): value is ExternalEmbedProviderKey {
    return value in externalEmbedProviders;
}

export function buildExternalEmbedSrc(
    provider: string,
    id: string,
): string | null {
    if (!isExternalEmbedProviderKey(provider)) {
        return null;
    }
    const config = externalEmbedProviders[provider];
    return config.idPattern.test(id) ? config.buildSrc(id) : null;
}

export function detectExternalEmbed(
    rawUrl: string,
): { provider: ExternalEmbedProviderKey; embedId: string } | null {
    let parsed: URL;
    try {
        parsed = new URL(rawUrl.trim());
    } catch {
        return null;
    }

    for (const [providerKey, config] of Object.entries(
        externalEmbedProviders,
    ) as [ExternalEmbedProviderKey, ExternalEmbedProvider][]) {
        const candidate = config.extractId(parsed);
        if (candidate && config.idPattern.test(candidate)) {
            return { provider: providerKey, embedId: candidate };
        }
    }

    return null;
}
