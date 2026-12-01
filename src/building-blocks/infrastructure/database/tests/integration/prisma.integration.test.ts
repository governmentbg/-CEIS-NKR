import { describe, expect, it } from "vitest";

import { prisma } from "../../prisma";

type TimeZoneSetting = {
    readonly setting: string;
    readonly source: string;
};

describe("prisma", () => {
    describe("success", () => {
        it("runs its sessions in UTC set by the connection, not the server default", async () => {
            // Arrange
            const expectedTimeZone = "UTC";

            // Act
            const [timeZone] = await prisma.$queryRaw<TimeZoneSetting[]>`
                SELECT setting, source
                FROM pg_settings
                WHERE name = 'TimeZone'
            `;

            // Assert
            expect(timeZone).toEqual({
                setting: expectedTimeZone,
                source: "client",
            });
        });
    });
});
