const pdfContentType = "application/pdf";

// The object URL must outlive the click that consumes it; browsers abort a
// download whose blob was revoked in the same tick.
const objectUrlLifetimeMilliseconds = 60_000;

export function downloadPdfPreview(
    fileName: string,
    contentBase64: string,
): void {
    const binary = window.atob(contentBase64);
    const bytes = Uint8Array.from(binary, (character) =>
        character.charCodeAt(0),
    );
    const url = URL.createObjectURL(
        new Blob([bytes], { type: pdfContentType }),
    );

    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), objectUrlLifetimeMilliseconds);
}
