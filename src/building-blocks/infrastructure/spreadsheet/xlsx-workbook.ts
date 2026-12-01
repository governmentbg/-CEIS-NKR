import "server-only";

import { ZipArchive } from "archiver";

export type XlsxColumn = {
    readonly header: string;
    /** Column width in character units, as Excel measures them. */
    readonly width?: number;
};

export type XlsxCellValue = string | number | null | undefined;

export type XlsxSheet = {
    readonly name: string;
    readonly columns: readonly XlsxColumn[];
    readonly rows: ReadonlyArray<readonly XlsxCellValue[]>;
};

type XlsxPart = {
    readonly name: string;
    readonly content: string;
};

const spreadsheetNamespace =
    "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const relationshipNamespace =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const packageRelationshipNamespace =
    "http://schemas.openxmlformats.org/package/2006/relationships";

const xmlDeclaration =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

// Style indexes into the `cellXfs` list written by `buildStylesPart`.
const defaultStyleIndex = 0;
const headerStyleIndex = 1;

const maxSheetNameLength = 31;
// Excel rejects a workbook whose sheet name contains any of these.
const forbiddenSheetNameCharacters = /[\\/?*[\]:]/g;

/**
 * Builds an Office Open XML spreadsheet (`.xlsx`) in memory and returns its
 * bytes. The file is a ZIP of XML parts, so it is assembled with the ZIP
 * archiver the project already uses rather than a spreadsheet library.
 *
 * Every cell is written as an inline string or a number — never as a formula —
 * so exported user data cannot be interpreted as a formula the way a leading
 * `=`, `+`, `-`, or `@` would be in a CSV export.
 */
export async function createXlsxWorkbook(sheet: XlsxSheet): Promise<Buffer> {
    const parts: readonly XlsxPart[] = [
        { name: "[Content_Types].xml", content: buildContentTypesPart() },
        { name: "_rels/.rels", content: buildPackageRelationshipsPart() },
        { name: "xl/workbook.xml", content: buildWorkbookPart(sheet.name) },
        {
            name: "xl/_rels/workbook.xml.rels",
            content: buildWorkbookRelationshipsPart(),
        },
        { name: "xl/styles.xml", content: buildStylesPart() },
        {
            name: "xl/worksheets/sheet1.xml",
            content: buildWorksheetPart(sheet),
        },
    ];

    const archive = new ZipArchive({ zlib: { level: 9 } });
    const chunks: Buffer[] = [];
    const archived = new Promise<void>((resolve, reject) => {
        archive.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
        archive.on("error", reject);
        archive.on("end", resolve);
    });

    for (const part of parts) {
        archive.append(Buffer.from(part.content, "utf8"), { name: part.name });
    }

    // `finalize()` resolves only once every byte has been emitted, which the
    // `data` listener above is already draining; errors surface through
    // `archived` instead, so its own rejection is intentionally not awaited.
    archive.finalize().catch(() => {});
    await archived;

    return Buffer.concat(chunks);
}

function buildContentTypesPart(): string {
    const documentType =
        "application/vnd.openxmlformats-officedocument.spreadsheetml";

    return `${xmlDeclaration}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${documentType}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${documentType}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${documentType}.styles+xml"/></Types>`;
}

function buildPackageRelationshipsPart(): string {
    return `${xmlDeclaration}<Relationships xmlns="${packageRelationshipNamespace}"><Relationship Id="rId1" Type="${relationshipNamespace}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
}

function buildWorkbookPart(sheetName: string): string {
    return `${xmlDeclaration}<workbook xmlns="${spreadsheetNamespace}" xmlns:r="${relationshipNamespace}"><sheets><sheet name="${escapeXml(toSafeSheetName(sheetName))}" sheetId="1" r:id="rId1"/></sheets></workbook>`;
}

function buildWorkbookRelationshipsPart(): string {
    return `${xmlDeclaration}<Relationships xmlns="${packageRelationshipNamespace}"><Relationship Id="rId1" Type="${relationshipNamespace}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${relationshipNamespace}/styles" Target="styles.xml"/></Relationships>`;
}

// Excel requires the two built-in fills (`none` and `gray125`) to be present
// even when unused, and rejects the workbook otherwise.
function buildStylesPart(): string {
    return `${xmlDeclaration}<styleSheet xmlns="${spreadsheetNamespace}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`;
}

function buildWorksheetPart(sheet: XlsxSheet): string {
    const columns = sheet.columns
        .map((column, index) =>
            column.width === undefined
                ? ""
                : `<col min="${index + 1}" max="${index + 1}" width="${column.width}" customWidth="1"/>`,
        )
        .join("");

    const headerRow = buildRow(
        1,
        sheet.columns.map((column) => column.header),
        headerStyleIndex,
    );

    const bodyRows = sheet.rows
        .map((row, index) => buildRow(index + 2, row, defaultStyleIndex))
        .join("");

    const columnsXml = columns ? `<cols>${columns}</cols>` : "";

    return `${xmlDeclaration}<worksheet xmlns="${spreadsheetNamespace}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${columnsXml}<sheetData>${headerRow}${bodyRows}</sheetData></worksheet>`;
}

function buildRow(
    rowNumber: number,
    values: readonly XlsxCellValue[],
    styleIndex: number,
): string {
    const cells = values
        .map((value, index) =>
            buildCell(`${toColumnName(index)}${rowNumber}`, value, styleIndex),
        )
        .join("");

    return `<row r="${rowNumber}">${cells}</row>`;
}

function buildCell(
    reference: string,
    value: XlsxCellValue,
    styleIndex: number,
): string {
    const style = styleIndex === defaultStyleIndex ? "" : ` s="${styleIndex}"`;

    if (value === null || value === undefined || value === "") {
        return `<c r="${reference}"${style}/>`;
    }

    if (typeof value === "number") {
        // A non-finite number has no valid spreadsheet representation, so it
        // falls through to its textual form rather than corrupting the file.
        if (Number.isFinite(value)) {
            return `<c r="${reference}"${style}><v>${value}</v></c>`;
        }
    }

    return `<c r="${reference}"${style} t="inlineStr"><is><t xml:space="preserve">${escapeXml(String(value))}</t></is></c>`;
}

function toColumnName(index: number): string {
    let name = "";
    let remaining = index + 1;

    while (remaining > 0) {
        const position = (remaining - 1) % 26;
        name = String.fromCodePoint(65 + position) + name;
        remaining = Math.floor((remaining - 1) / 26);
    }

    return name;
}

function toSafeSheetName(name: string): string {
    const sanitized = name
        .replaceAll(forbiddenSheetNameCharacters, " ")
        .trim()
        .slice(0, maxSheetNameLength);

    return sanitized || "Sheet1";
}

// XML 1.0 forbids most C0 control characters outright, and Excel refuses to
// open a workbook containing one, so they are dropped instead of escaped.
// biome-ignore lint/suspicious/noControlCharactersInRegex: stripping them is the point
const invalidXmlCharacters = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;

const xmlEntities: Readonly<Record<string, string>> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&apos;",
};

function escapeXml(value: string): string {
    return value
        .replaceAll(invalidXmlCharacters, "")
        .replaceAll(/[&<>"']/g, (character) => xmlEntities[character]);
}
