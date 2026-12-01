import "server-only";

export type CsvCellValue = string | number | null | undefined;

export type CsvFile = {
    readonly columns: readonly string[];
    readonly rows: ReadonlyArray<readonly CsvCellValue[]>;
};

const lineBreak = "\r\n";
// Excel and LibreOffice detect UTF-8 CSV only behind a BOM; without it Cyrillic
// text is misread as another encoding and renders as mojibake.
const utf8Bom = "﻿";

// A cell whose text starts with one of these is read as a formula by Excel and
// LibreOffice (CSV formula injection) rather than as literal text. Prefixing it
// with an apostrophe keeps every spreadsheet reader showing the literal value;
// see the same protection's rationale in xlsx-workbook.ts.
const formulaTriggerCharacters = new Set(["=", "+", "-", "@"]);

function neutralizeFormula(value: string): string {
    return formulaTriggerCharacters.has(value.charAt(0)) ? `'${value}` : value;
}

function toCellText(value: CsvCellValue): string {
    if (value === null || value === undefined) {
        return "";
    }

    return typeof value === "number" ? String(value) : neutralizeFormula(value);
}

function escapeField(value: string): string {
    return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

function buildLine(values: readonly CsvCellValue[]): string {
    return values.map((value) => escapeField(toCellText(value))).join(",");
}

/**
 * Builds a CSV file as UTF-8 bytes with a BOM, escaping every field and
 * neutralizing values that would otherwise be read as a formula.
 */
export function createCsvFile(file: CsvFile): Buffer {
    const lines = [buildLine(file.columns), ...file.rows.map(buildLine)];

    return Buffer.from(utf8Bom + lines.join(lineBreak) + lineBreak, "utf8");
}
