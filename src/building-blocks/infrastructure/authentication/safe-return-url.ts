const fallbackReturnUrl = "/";
// A backslash is a path separator for special schemes, so `/\host` resolves to
// the same origin as `//host` once the value reaches a URL parser or a browser.
const protocolRelativePathPattern = /^\/[/\\]/;

// Only same-site paths may be handed back to a redirect, so anything that could
// leave the application (absolute URLs, protocol-relative paths) collapses to
// the fallback.
export function toSafeReturnUrl(value: string | null | undefined): string {
    if (typeof value !== "string" || !value) {
        return fallbackReturnUrl;
    }

    const trimmedValue = value.trim();

    if (
        !trimmedValue.startsWith("/") ||
        protocolRelativePathPattern.test(trimmedValue)
    ) {
        return fallbackReturnUrl;
    }

    return trimmedValue;
}
