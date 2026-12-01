import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/modules/public-concessions", () => ({
    exportPublicConcessionsRegisterToCsv: vi.fn(),
    exportPublicConcessionsRegisterToExcel: vi.fn(),
}));

import { buildContentDispositionHeader } from "@/building-blocks/document";
import {
    exportPublicConcessionsRegisterToCsv,
    exportPublicConcessionsRegisterToExcel,
} from "@/modules/public-concessions";
import { GET } from "../../route";

const exportToCsv = vi.mocked(exportPublicConcessionsRegisterToCsv);
const exportToExcel = vi.mocked(exportPublicConcessionsRegisterToExcel);

const exportUrl = "http://localhost/concessions/export";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("GET concessions register export", () => {
    describe("success", () => {
        it("answers with the Excel export built from the first value of each search parameter", async () => {
            // Arrange
            const fileName = "Концесии.xlsx";
            const content = Buffer.from("excel-content");
            exportToExcel.mockResolvedValue({
                fileName,
                content,
                isTruncated: false,
            });

            // Act
            const response = await GET(
                new NextRequest(
                    `${exportUrl}?format=xlsx&search=first&search=second`,
                ),
            );

            // Assert
            expect(exportToExcel).toHaveBeenCalledWith({
                format: "xlsx",
                search: "first",
            });
            expect(exportToCsv).not.toHaveBeenCalled();
            expect(response.status).toBe(200);
            expect(response.headers.get("Content-Type")).toBe(
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            );
            expect(response.headers.get("Content-Length")).toBe(
                String(content.byteLength),
            );
            expect(response.headers.get("Content-Disposition")).toBe(
                buildContentDispositionHeader(fileName),
            );
            expect(response.headers.get("Cache-Control")).toBe("no-store");
            expect(response.headers.get("X-Export-Truncated")).toBeNull();
            expect(Buffer.from(await response.arrayBuffer())).toEqual(content);
        });

        it("answers with the CSV export and flags a truncated result", async () => {
            // Arrange
            const fileName = "concessions.csv";
            const content = Buffer.from("csv-content");
            exportToCsv.mockResolvedValue({
                fileName,
                content,
                isTruncated: true,
            });

            // Act
            const response = await GET(
                new NextRequest(`${exportUrl}?format=csv`),
            );

            // Assert
            expect(exportToCsv).toHaveBeenCalledWith({ format: "csv" });
            expect(exportToExcel).not.toHaveBeenCalled();
            expect(response.headers.get("Content-Type")).toBe(
                "text/csv; charset=utf-8",
            );
            expect(response.headers.get("X-Export-Truncated")).toBe("true");
            expect(Buffer.from(await response.arrayBuffer())).toEqual(content);
        });

        it("answers an unsupported export format with a bad request", async () => {
            // Arrange
            const request = new NextRequest(`${exportUrl}?format=pdf`);

            // Act
            const response = await GET(request);

            // Assert
            expect(response.status).toBe(400);
            expect(exportToCsv).not.toHaveBeenCalled();
            expect(exportToExcel).not.toHaveBeenCalled();
        });
    });
});
