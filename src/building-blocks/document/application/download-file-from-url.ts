import { resolveDownloadFileName } from "./resolve-download-file-name";

// The object URL must outlive the click that consumes it; browsers abort a
// download whose blob was revoked in the same tick.
const objectUrlLifetimeMilliseconds = 60_000;

// Saves a file without leaving the page: no tab a popup blocker could reject
// and no top-level navigation that would fire the unsaved-changes beforeunload
// prompt. A same-origin URL downloads through a native anchor click, which
// streams. A cross-origin presigned URL is fetched into a blob first, because
// browsers ignore the anchor download attribute across origins and would
// navigate instead. Returns false when the file could not be retrieved, which
// includes a storage origin whose CORS rules block the fetch: the outcome of a
// navigation cannot be observed, so it is never reported as a download.
export async function downloadFileFromUrl(url: string): Promise<boolean> {
    const resolvedUrl = new URL(url, window.location.origin);

    if (resolvedUrl.origin === window.location.origin) {
        clickDownloadAnchor(resolvedUrl.toString(), "");
        return true;
    }

    try {
        const response = await fetch(resolvedUrl);
        if (!response.ok) {
            return false;
        }

        const objectUrl = URL.createObjectURL(await response.blob());
        clickDownloadAnchor(
            objectUrl,
            resolveDownloadFileName(
                resolvedUrl,
                response.headers.get("content-disposition"),
            ),
        );
        setTimeout(
            () => URL.revokeObjectURL(objectUrl),
            objectUrlLifetimeMilliseconds,
        );

        return true;
    } catch {
        return false;
    }
}

function clickDownloadAnchor(href: string, fileName: string): void {
    const link = document.createElement("a");
    link.href = href;
    link.download = fileName;
    link.click();
}
