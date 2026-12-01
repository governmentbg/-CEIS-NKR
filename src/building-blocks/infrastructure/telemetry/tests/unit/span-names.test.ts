import { describe, expect, it } from "vitest";

import { applicationSpanNames, toApplicationSpanName } from "../../span-names";

describe("toApplicationSpanName", () => {
    describe("success", () => {
        it("prefixes a span name with the application name", () => {
            // Arrange
            const appName = "nkr-app";
            const spanName = applicationSpanNames.databaseTransaction;

            // Act
            const prefixed = toApplicationSpanName(appName, spanName);

            // Assert
            expect(prefixed).toBe("nkr-app.database.transaction");
        });

        it("returns a span name unchanged when it already starts with the application name", () => {
            // Arrange
            const appName = "worker";
            const spanName = applicationSpanNames.domainEventWorkerJobExecute;

            // Act
            const result = toApplicationSpanName(appName, spanName);

            // Assert
            expect(result).toBe(spanName);
        });
    });
});
