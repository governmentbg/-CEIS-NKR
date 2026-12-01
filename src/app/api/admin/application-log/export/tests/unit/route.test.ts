import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/authorization")
        >()),
        authorizationService: { requirePermissions: vi.fn() },
    }),
);
vi.mock("@/modules/core", () => ({
    exportApplicationLog: vi.fn(),
}));

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { exportApplicationLog } from "@/modules/core";
import { GET } from "../../route";

const requirePermissions = vi.mocked(authorizationService.requirePermissions);
const exportLog = vi.mocked(exportApplicationLog);

const exportUrl = "http://localhost/api/admin/application-log/export";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("GET application log export", () => {
    describe("success", () => {
        it("answers with the spreadsheet built from the first value of each search parameter", async () => {
            // Arrange
            const fileName = "Журнал 2026.xlsx";
            const content = Buffer.from("spreadsheet-content");
            exportLog.mockResolvedValue({
                fileName,
                content,
                isTruncated: false,
            });

            // Act
            const response = await GET(
                new NextRequest(
                    `${exportUrl}?module=news&module=procedure&page=2`,
                ),
            );

            // Assert
            expect(requirePermissions).toHaveBeenCalledWith({
                permissions: {
                    registry: [authorizationPermissions.registry.viewAudit],
                },
            });
            expect(exportLog).toHaveBeenCalledWith({
                module: "news",
                page: "2",
            });
            expect(response.status).toBe(200);
            expect(response.headers.get("Content-Type")).toBe(
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            );
            expect(response.headers.get("Content-Length")).toBe(
                String(content.byteLength),
            );
            expect(response.headers.get("Content-Disposition")).toBe(
                `attachment; filename="______ 2026.xlsx"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
            );
            expect(response.headers.get("Cache-Control")).toBe("no-store");
            expect(response.headers.get("X-Export-Truncated")).toBeNull();
            expect(Buffer.from(await response.arrayBuffer())).toEqual(content);
        });

        it("flags an export the row cap truncated", async () => {
            // Arrange
            exportLog.mockResolvedValue({
                fileName: "application-log.xlsx",
                content: Buffer.from("spreadsheet-content"),
                isTruncated: true,
            });

            // Act
            const response = await GET(new NextRequest(exportUrl));

            // Assert
            expect(exportLog).toHaveBeenCalledWith({});
            expect(response.headers.get("X-Export-Truncated")).toBe("true");
        });
    });

    describe("failure", () => {
        it("refuses the export without the audit permission", async () => {
            // Arrange
            const forbiddenError = new Error("NEXT_FORBIDDEN");
            requirePermissions.mockRejectedValueOnce(forbiddenError);

            // Act
            const responsePromise = GET(new NextRequest(exportUrl));

            // Assert
            await expect(responsePromise).rejects.toBe(forbiddenError);
            expect(exportLog).not.toHaveBeenCalled();
        });
    });
});
