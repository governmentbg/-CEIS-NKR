import { describe, expect, it } from "vitest";

import { createCsvFile } from "../../csv-file";

describe("createCsvFile", () => {
    describe("success", () => {
        it("writes a UTF-8 BOM followed by the header and each row", () => {
            // Arrange
            const file = {
                columns: ["Name", "City"],
                rows: [["Ada", "Sofia"]],
            };

            // Act
            const csv = createCsvFile(file);

            // Assert
            expect(csv.toString("utf8")).toBe("﻿Name,City\r\nAda,Sofia\r\n");
        });

        it("quotes a field containing a comma, quote, or line break", () => {
            // Arrange
            const file = {
                columns: ["Data"],
                rows: [["a,b"], ['a"b'], ["a\nb"]],
            };

            // Act
            const csv = createCsvFile(file);

            // Assert
            const text = csv.toString("utf8");
            expect(text).toContain('"a,b"');
            expect(text).toContain('"a""b"');
            expect(text).toContain('"a\nb"');
        });

        it("prefixes a value that looks like a formula with an apostrophe", () => {
            // Arrange
            const file = {
                columns: ["Data"],
                rows: [["=1+1"], ["+1"], ["-1"], ["@SUM(1)"]],
            };

            // Act
            const csv = createCsvFile(file);

            // Assert
            const text = csv.toString("utf8");
            expect(text).toContain("'=1+1");
            expect(text).toContain("'+1");
            expect(text).toContain("'-1");
            expect(text).toContain("'@SUM(1)");
        });

        it("writes a number as-is and an empty value as a blank field", () => {
            // Arrange
            const file = {
                columns: ["Count", "Note"],
                rows: [[42, null]],
            };

            // Act
            const csv = createCsvFile(file);

            // Assert
            expect(csv.toString("utf8")).toContain("42,\r\n");
        });
    });
});
