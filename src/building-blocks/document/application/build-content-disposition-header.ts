const rfc5987ReservedCharacterEscapes: Readonly<Record<string, string>> = {
    "'": "%27",
    "(": "%28",
    ")": "%29",
    "*": "%2A",
};

export function buildContentDispositionHeader(fileName: string): string {
    const asciiFallback = fileName
        .replaceAll(/[^\x20-\x7e]/g, "_")
        .replaceAll("\\", "\\\\")
        .replaceAll('"', "'");

    const rfc5987EncodedFileName = encodeURIComponent(fileName).replaceAll(
        /['()*]/g,
        (char) => rfc5987ReservedCharacterEscapes[char],
    );

    return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${rfc5987EncodedFileName}`;
}
