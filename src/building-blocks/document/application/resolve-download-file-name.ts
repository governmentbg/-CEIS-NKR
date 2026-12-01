export function resolveDownloadFileName(
    url: URL,
    contentDispositionHeader: string | null,
): string {
    // Presigned download URLs repeat the attachment header in their
    // `response-content-disposition` query parameter, so the file name stays
    // recoverable even when CORS hides the response header from scripts.
    return (
        parseContentDispositionFileName(contentDispositionHeader) ??
        parseContentDispositionFileName(
            url.searchParams.get("response-content-disposition"),
        ) ??
        ""
    );
}

function parseContentDispositionFileName(value: string | null): string | null {
    if (!value) {
        return null;
    }

    const encodedFileName = /filename\*=UTF-8''([^;]+)/i.exec(value)?.[1];
    if (encodedFileName) {
        try {
            return decodeURIComponent(encodedFileName.trim());
        } catch {
            // Malformed percent-encoding; fall back to the plain file name.
        }
    }

    const quotedFileName = /filename="([^"]*)"/i.exec(value)?.[1];
    if (quotedFileName) {
        return quotedFileName;
    }

    const plainFileName = /(?:^|;)\s*filename=([^;]+)/i
        .exec(value)?.[1]
        ?.trim();

    return plainFileName ? plainFileName : null;
}
