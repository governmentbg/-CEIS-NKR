const xmlEscapes: Record<string, string> = {
    '"': "&quot;",
    "&": "&amp;",
    "'": "&apos;",
    "<": "&lt;",
    ">": "&gt;",
};

export function escapeXml(value: string): string {
    return value.replaceAll(/["&'<>]/g, (character) => xmlEscapes[character]);
}
