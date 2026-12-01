import "server-only";

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import { Font } from "@react-pdf/renderer";

const ptSerifFilesDir = join(
    process.cwd(),
    "node_modules",
    "@fontsource",
    "pt-serif",
    "files",
);

const ptSerifCyrillic400 = join(
    ptSerifFilesDir,
    "pt-serif-cyrillic-400-normal.woff",
);
const ptSerifCyrillic700 = join(
    ptSerifFilesDir,
    "pt-serif-cyrillic-700-normal.woff",
);
const ptSerifCyrillic400Italic = join(
    ptSerifFilesDir,
    "pt-serif-cyrillic-400-italic.woff",
);
const ptSerifCyrillic700Italic = join(
    ptSerifFilesDir,
    "pt-serif-cyrillic-700-italic.woff",
);
const ptSerifLatin400 = join(ptSerifFilesDir, "pt-serif-latin-400-normal.woff");
const ptSerifLatin700 = join(ptSerifFilesDir, "pt-serif-latin-700-normal.woff");
const ptSerifLatin400Italic = join(
    ptSerifFilesDir,
    "pt-serif-latin-400-italic.woff",
);
const ptSerifLatin700Italic = join(
    ptSerifFilesDir,
    "pt-serif-latin-700-italic.woff",
);

const loraFilesDir = join(
    process.cwd(),
    "node_modules",
    "@fontsource",
    "lora",
    "files",
);

const cyrillicFamily = "PtSerif";
const latinFamily = "PtSerifLatin";
const accentedCyrillicFamily = "LoraCyrillic";
const signsFamily = "LoraMath";

// PT Serif ships as per-subset woff files: the Cyrillic subset covers the
// letters and "№" but not digits/punctuation, and the Latin subset covers
// digits/punctuation/quotes but not Cyrillic. Registering both and listing
// them as a stack lets @react-pdf substitute glyphs per character so mixed
// Bulgarian text such as "чл. 71, ал. 1" renders fully instead of as tofu.
//
// The Latin subset must come first. Both subsets cover U+0020, so with the
// Cyrillic subset first every space resolves to it and extends its run over
// the punctuation that follows — punctuation it has no glyph for, which then
// draws as .notdef (a box). Leading with the Latin subset keeps spaces and
// punctuation in the one subset that covers both.
//
// PT Serif has no glyph at all for "ѝ", "Ѝ", "ѐ", "Ѐ", nor for "′", "″", "≤",
// "≥" and "≠", and a character no font in the stack covers is not left blank:
// it is drawn as an unrelated one ("ѝ" as "]", "41′51″" as "415213"). The two
// Lora subsets at the end supply exactly those glyphs. Lora was picked because
// its letters match PT Serif's height and weight most closely and its line
// metrics fit inside PT Serif's, so a line that borrows a glyph keeps its place.
export const pdfSerifFontFamily: string[] = [
    latinFamily,
    cyrillicFamily,
    accentedCyrillicFamily,
    signsFamily,
];

// The two subsets make every switch between a Cyrillic and a Latin glyph a
// syllable boundary to @react-pdf, which may break a line there — between
// "дата" and ":" — and draw the hyphen it inserts in the Cyrillic subset, which
// has no hyphen glyph (a box). PdfText passes it as `hyphenationPenalty`, and the
// line breaker treats it as infinite and forbids those breaks; words still wrap at
// spaces, and real hyphenation is disabled below anyway.
export const pdfNoSyllableBreakPenalty = 10_000;

let registered = false;

export function ensurePdfFontsRegistered(): void {
    if (registered) {
        return;
    }

    Font.register({
        family: cyrillicFamily,
        fonts: [
            { src: ptSerifCyrillic400 },
            { src: ptSerifCyrillic700, fontWeight: "bold" },
            { src: ptSerifCyrillic400Italic, fontStyle: "italic" },
            {
                src: ptSerifCyrillic700Italic,
                fontWeight: "bold",
                fontStyle: "italic",
            },
        ],
    });

    // The Cyrillic and Latin subsets share the same internal PostScript name
    // ("PTSerif-Regular"/"PTSerif-Bold"). @react-pdf's PDF font embedder keys
    // embedded fonts by PostScript name, so it would collapse the two subsets
    // into one and draw Latin glyph ids against the Cyrillic subset (garbled
    // digits/punctuation). Re-emitting the Latin subsets with a unique name
    // keeps them as distinct embedded fonts so the per-character substitution
    // above works.
    Font.register({
        family: latinFamily,
        fonts: [
            {
                src: renamedFontDataUrl(ptSerifLatin400, {
                    familyName: "PtSerifLatin",
                    subfamilyName: "Regular",
                    postscriptName: "PtSerifLatin-Regular",
                }),
            },
            {
                src: renamedFontDataUrl(ptSerifLatin700, {
                    familyName: "PtSerifLatin",
                    subfamilyName: "Bold",
                    postscriptName: "PtSerifLatin-Bold",
                }),
                fontWeight: "bold",
            },
            {
                src: renamedFontDataUrl(ptSerifLatin400Italic, {
                    familyName: "PtSerifLatin",
                    subfamilyName: "Italic",
                    postscriptName: "PtSerifLatin-Italic",
                }),
                fontStyle: "italic",
            },
            {
                src: renamedFontDataUrl(ptSerifLatin700Italic, {
                    familyName: "PtSerifLatin",
                    subfamilyName: "Bold Italic",
                    postscriptName: "PtSerifLatin-BoldItalic",
                }),
                fontWeight: "bold",
                fontStyle: "italic",
            },
        ],
    });

    // The two Lora subsets also share one PostScript name, yet are registered
    // as shipped: the embedder tells fonts of one name apart by their checksum,
    // which differs between subsets, and leaving the files untouched keeps them
    // clear of the licence's ban on modified versions named "Lora".
    Font.register({
        family: accentedCyrillicFamily,
        fonts: loraSubsetFonts("cyrillic"),
    });
    Font.register({ family: signsFamily, fonts: loraSubsetFonts("math") });

    // The Bulgarian legal copy is pre-formatted; disable hyphenation so words
    // are never split with hyphens across line breaks.
    Font.registerHyphenationCallback((word) => [word]);

    registered = true;
}

function loraSubsetFonts(subset: string) {
    const file = (variant: string) =>
        join(loraFilesDir, `lora-${subset}-${variant}.woff`);

    return [
        { src: file("400-normal") },
        { src: file("700-normal"), fontWeight: "bold" as const },
        { src: file("400-italic"), fontStyle: "italic" as const },
        {
            src: file("700-italic"),
            fontWeight: "bold" as const,
            fontStyle: "italic" as const,
        },
    ];
}

interface FontNames {
    readonly familyName: string;
    readonly subfamilyName: string;
    readonly postscriptName: string;
}

function renamedFontDataUrl(woffPath: string, names: FontNames): string {
    const sfnt = woffToSfntWithNames(readFileSync(woffPath), names);
    return `data:font/ttf;base64,${sfnt.toString("base64")}`;
}

interface WoffTable {
    readonly tag: Buffer;
    data: Buffer;
}

function woffToSfntWithNames(woff: Buffer, names: FontNames): Buffer {
    const flavor = woff.readUInt32BE(4);
    const numTables = woff.readUInt16BE(12);

    const tables: WoffTable[] = [];
    let directoryOffset = 44;
    for (let i = 0; i < numTables; i += 1) {
        const tag = woff.subarray(directoryOffset, directoryOffset + 4);
        const tableOffset = woff.readUInt32BE(directoryOffset + 4);
        const compLength = woff.readUInt32BE(directoryOffset + 8);
        const origLength = woff.readUInt32BE(directoryOffset + 12);
        const compressed = woff.subarray(tableOffset, tableOffset + compLength);
        const data =
            compLength === origLength
                ? Buffer.from(compressed)
                : inflateSync(compressed);
        tables.push({ tag, data });
        directoryOffset += 20;
    }

    const nameTable = tables.find(
        (table) => table.tag.toString("latin1") === "name",
    );
    if (!nameTable) {
        throw new Error(
            `Cannot rename font to "${names.postscriptName}": woff has no "name" table`,
        );
    }
    nameTable.data = buildNameTable(names);

    return assembleSfnt(flavor, tables);
}

const NAME_IDS = {
    familyName: 1,
    subfamilyName: 2,
    fullName: 4,
    postscriptName: 6,
} as const;

function buildNameTable(names: FontNames): Buffer {
    const records = [
        { id: NAME_IDS.familyName, value: names.familyName },
        { id: NAME_IDS.subfamilyName, value: names.subfamilyName },
        {
            id: NAME_IDS.fullName,
            value: `${names.familyName} ${names.subfamilyName}`,
        },
        { id: NAME_IDS.postscriptName, value: names.postscriptName },
    ];

    const encoded = records.map((record) => ({
        id: record.id,
        bytes: Buffer.from(record.value, "utf16le").swap16(),
    }));

    const header = Buffer.alloc(6);
    header.writeUInt16BE(0, 0);
    header.writeUInt16BE(encoded.length, 2);
    header.writeUInt16BE(6 + encoded.length * 12, 4);

    const recordTable = Buffer.alloc(encoded.length * 12);
    let stringOffset = 0;
    encoded.forEach((record, index) => {
        const base = index * 12;
        recordTable.writeUInt16BE(3, base); // Windows platform
        recordTable.writeUInt16BE(1, base + 2); // Unicode BMP encoding
        recordTable.writeUInt16BE(0x409, base + 4); // en-US
        recordTable.writeUInt16BE(record.id, base + 6);
        recordTable.writeUInt16BE(record.bytes.length, base + 8);
        recordTable.writeUInt16BE(stringOffset, base + 10);
        stringOffset += record.bytes.length;
    });

    return Buffer.concat([
        header,
        recordTable,
        ...encoded.map((record) => record.bytes),
    ]);
}

function assembleSfnt(flavor: number, tables: readonly WoffTable[]): Buffer {
    const numTables = tables.length;
    const highestPowerOfTwo = 1 << Math.floor(Math.log2(numTables));

    const header = Buffer.alloc(12);
    header.writeUInt32BE(flavor, 0);
    header.writeUInt16BE(numTables, 4);
    header.writeUInt16BE(highestPowerOfTwo * 16, 6);
    header.writeUInt16BE(Math.floor(Math.log2(numTables)), 8);
    header.writeUInt16BE(numTables * 16 - highestPowerOfTwo * 16, 10);

    const directory = Buffer.alloc(numTables * 16);
    const chunks: Buffer[] = [];
    let dataOffset = 12 + numTables * 16;

    tables.forEach((table, index) => {
        const padded = Buffer.alloc((table.data.length + 3) & ~3);
        table.data.copy(padded);

        const base = index * 16;
        table.tag.copy(directory, base);
        directory.writeUInt32BE(tableChecksum(padded), base + 4);
        directory.writeUInt32BE(dataOffset, base + 8);
        directory.writeUInt32BE(table.data.length, base + 12);

        chunks.push(padded);
        dataOffset += padded.length;
    });

    return Buffer.concat([header, directory, ...chunks]);
}

function tableChecksum(paddedData: Buffer): number {
    let sum = 0;
    for (let offset = 0; offset < paddedData.length; offset += 4) {
        sum = (sum + paddedData.readUInt32BE(offset)) >>> 0;
    }
    return sum;
}
