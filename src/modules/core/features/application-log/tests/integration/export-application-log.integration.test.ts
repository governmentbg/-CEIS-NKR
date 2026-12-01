import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    applicationLogService,
} from "@/building-blocks/application-log";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";
import { readZipEntryText } from "@/tests/zip-archive-reader";

import { exportApplicationLog } from "../../application/export-application-log/export-application-log";

describe("exportApplicationLog", () => {
    describe("success", () => {
        it("writes a workbook holding the entries the same filters select", async () => {
            // Arrange
            const email = uniqueEmail("applog-export");
            const marker = uniqueName("export-marker");
            const ipAddress = "203.0.113.19";
            const { employeeUserId } = await createConcedent({
                organizationName: uniqueName("AppLogExport Municipality"),
                concedentName: uniqueName("AppLogExport Concedent"),
                invitationEmail: email,
            });
            await applicationLogService.log({
                moduleType: applicationLogModuleType.user,
                operationType: applicationLogOperationType.logIn,
                createdByUserId: employeeUserId,
                ipAddress,
                context: { marker },
            });

            // Act
            const result = await exportApplicationLog({
                search: marker,
                scope: "context",
            });

            // Assert
            const worksheet = readZipEntryText(
                result.content,
                "xl/worksheets/sheet1.xml",
            );
            expect(result.fileName).toMatch(/\.xlsx$/);
            expect(result.isTruncated).toBe(false);
            expect(worksheet).toContain(email);
            expect(worksheet).toContain(ipAddress);
            expect(worksheet).toContain(`marker: ${marker}`);
        });

        it("writes only the header row when no entry matches the filters", async () => {
            // Act
            const result = await exportApplicationLog({
                search: uniqueName("no-such-marker"),
                scope: "context",
            });

            // Assert
            const worksheet = readZipEntryText(
                result.content,
                "xl/worksheets/sheet1.xml",
            );
            expect(worksheet).toContain('<row r="1">');
            expect(worksheet).not.toContain('<row r="2">');
        });
    });
});
