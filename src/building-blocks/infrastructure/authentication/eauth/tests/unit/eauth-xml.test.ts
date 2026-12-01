import { describe, expect, it } from "vitest";

import { escapeXml } from "../../eauth-xml";

describe("escapeXml", () => {
    describe("success", () => {
        it("escapes every XML special character", () => {
            // Arrange
            const value = `<name a="1" b='2'>Tom & Jerry</name>`;

            // Act
            const result = escapeXml(value);

            // Assert
            expect(result).toBe(
                "&lt;name a=&quot;1&quot; b=&apos;2&apos;&gt;Tom &amp; Jerry&lt;/name&gt;",
            );
        });

        it("returns a value without special characters unchanged", () => {
            // Arrange
            const value = "Иван Петров 123";

            // Act
            const result = escapeXml(value);

            // Assert
            expect(result).toBe(value);
        });
    });
});
