import { inflateSync } from "node:zlib";

export function toUnicodeMaps(pdf: Buffer): string[] {
    const content = pdf.toString("latin1");
    const streamStart = /\/Length (\d+)[^>]*>>\s*stream\r?\n/g;
    const maps: string[] = [];

    for (
        let match = streamStart.exec(content);
        match;
        match = streamStart.exec(content)
    ) {
        const start = match.index + match[0].length;
        const end = start + Number(match[1]);
        const stream = inflateSync(pdf.subarray(start, end)).toString("latin1");

        if (stream.includes("beginbfrange")) {
            maps.push(stream);
        }

        streamStart.lastIndex = end;
    }

    return maps;
}

export function codePointHex(character: string): string {
    return character.charCodeAt(0).toString(16).padStart(4, "0");
}
