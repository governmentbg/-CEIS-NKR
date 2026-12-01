import { ZipArchive } from "archiver";
import { afterEach, describe, expect, it, vi } from "vitest";

import { readZipEntries, readZipEntryText } from "@/tests/zip-archive-reader";

import { createXlsxWorkbook } from "../../xlsx-workbook";

const requiredParts = [
    "[Content_Types].xml",
    "_rels/.rels",
    "xl/workbook.xml",
    "xl/_rels/workbook.xml.rels",
    "xl/styles.xml",
    "xl/worksheets/sheet1.xml",
];

afterEach(() => {
    vi.restoreAllMocks();
});

describe("createXlsxWorkbook", () => {
    describe("success", () => {
        it("writes every part an Office Open XML package requires", async () => {
            // Arrange
            const sheet = {
                name: "Log",
                columns: [{ header: "Name", width: 20 }],
                rows: [["Ada"]],
            };

            // Act
            const workbook = await createXlsxWorkbook(sheet);

            // Assert
            expect([...readZipEntries(workbook).keys()]).toEqual(
                expect.arrayContaining(requiredParts),
            );
        });

        it("writes the header and each row as inline-string cells", async () => {
            // Arrange
            const header = "Action";
            const value = "Sign in";
            const sheet = {
                name: "Log",
                columns: [{ header }],
                rows: [[value]],
            };

            // Act
            const workbook = await createXlsxWorkbook(sheet);

            // Assert
            const worksheet = readZipEntryText(
                workbook,
                "xl/worksheets/sheet1.xml",
            );
            expect(worksheet).toContain(
                `<c r="A1" s="1" t="inlineStr"><is><t xml:space="preserve">${header}</t></is></c>`,
            );
            expect(worksheet).toContain(
                `<c r="A2" t="inlineStr"><is><t xml:space="preserve">${value}</t></is></c>`,
            );
        });

        it("escapes XML markup and drops control characters in a cell value", async () => {
            // Arrange
            const controlCharacter = String.fromCharCode(1);
            const value = `a<b & c"d${controlCharacter}`;
            const sheet = {
                name: "Log",
                columns: [{ header: "Data" }],
                rows: [[value]],
            };

            // Act
            const workbook = await createXlsxWorkbook(sheet);

            // Assert
            const worksheet = readZipEntryText(
                workbook,
                "xl/worksheets/sheet1.xml",
            );
            expect(worksheet).toContain("a&lt;b &amp; c&quot;d<");
            expect(worksheet).not.toContain(controlCharacter);
        });

        it("keeps a value that looks like a formula as text rather than a formula", async () => {
            // Arrange
            const value = "=1+1";
            const sheet = {
                name: "Log",
                columns: [{ header: "Data" }],
                rows: [[value]],
            };

            // Act
            const workbook = await createXlsxWorkbook(sheet);

            // Assert
            const worksheet = readZipEntryText(
                workbook,
                "xl/worksheets/sheet1.xml",
            );
            expect(worksheet).toContain(
                `<is><t xml:space="preserve">${value}</t></is>`,
            );
            expect(worksheet).not.toContain("<f>");
        });

        it("writes a number as a numeric cell and an empty value as a blank cell", async () => {
            // Arrange
            const sheet = {
                name: "Log",
                columns: [{ header: "Count" }, { header: "Note" }],
                rows: [[42, null]],
            };

            // Act
            const workbook = await createXlsxWorkbook(sheet);

            // Assert
            const worksheet = readZipEntryText(
                workbook,
                "xl/worksheets/sheet1.xml",
            );
            expect(worksheet).toContain('<c r="A2"><v>42</v></c>');
            expect(worksheet).toContain('<c r="B2"/>');
        });

        it("names columns beyond Z with their two-letter reference", async () => {
            // Arrange
            const columnCount = 28;
            const sheet = {
                name: "Log",
                columns: Array.from({ length: columnCount }, (_, index) => ({
                    header: `H${index}`,
                })),
                rows: [Array.from({ length: columnCount }, () => "x")],
            };

            // Act
            const workbook = await createXlsxWorkbook(sheet);

            // Assert
            const worksheet = readZipEntryText(
                workbook,
                "xl/worksheets/sheet1.xml",
            );
            expect(worksheet).toContain('<c r="Z1"');
            expect(worksheet).toContain('<c r="AB1"');
        });

        it("replaces characters Excel forbids in a sheet name", async () => {
            // Arrange
            const sheet = {
                name: "Log[2026]/all",
                columns: [{ header: "Name" }],
                rows: [],
            };

            // Act
            const workbook = await createXlsxWorkbook(sheet);

            // Assert
            expect(readZipEntryText(workbook, "xl/workbook.xml")).toContain(
                '<sheet name="Log 2026  all"',
            );
        });

        it("writes a non-finite number as text rather than as a numeric cell", async () => {
            // Arrange
            const sheet = {
                name: "Log",
                columns: [{ header: "Count" }, { header: "Ratio" }],
                rows: [[Number.POSITIVE_INFINITY, Number.NaN]],
            };

            // Act
            const workbook = await createXlsxWorkbook(sheet);

            // Assert
            const worksheet = readZipEntryText(
                workbook,
                "xl/worksheets/sheet1.xml",
            );
            expect(worksheet).toContain(
                '<c r="A2" t="inlineStr"><is><t xml:space="preserve">Infinity</t></is></c>',
            );
            expect(worksheet).toContain(
                '<c r="B2" t="inlineStr"><is><t xml:space="preserve">NaN</t></is></c>',
            );
        });

        it("falls back to the default sheet name when the name is only forbidden characters", async () => {
            // Arrange
            const sheet = {
                name: "[]/",
                columns: [{ header: "Name" }],
                rows: [],
            };

            // Act
            const workbook = await createXlsxWorkbook(sheet);

            // Assert
            expect(readZipEntryText(workbook, "xl/workbook.xml")).toContain(
                '<sheet name="Sheet1"',
            );
        });
    });

    describe("failure", () => {
        it("rejects with the archive error when the archive fails while finalizing", async () => {
            // Arrange
            const archiveError = new Error("archive write failed");
            vi.spyOn(ZipArchive.prototype, "finalize").mockImplementation(
                function (this: ZipArchive) {
                    this.emit("error", archiveError);
                    return Promise.reject(archiveError);
                },
            );
            const sheet = {
                name: "Log",
                columns: [{ header: "Name" }],
                rows: [["contract"]],
            };

            // Act
            const workbook = createXlsxWorkbook(sheet);

            // Assert
            await expect(workbook).rejects.toBe(archiveError);
        });
    });
});
