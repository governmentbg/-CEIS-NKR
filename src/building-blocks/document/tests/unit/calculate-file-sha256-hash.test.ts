import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { calculateFileSha256Hash } from "../../application/calculate-file-sha256-hash";

describe("calculateFileSha256Hash", () => {
    describe("success", () => {
        it("returns the base64-encoded SHA-256 digest of the file contents", async () => {
            // Arrange
            const contents = "Концесионен договор";
            const file = new File([contents], "contract.txt", {
                type: "text/plain",
            });

            // Act
            const result = await calculateFileSha256Hash(file);

            // Assert
            expect(result).toBe(
                createHash("sha256").update(contents, "utf8").digest("base64"),
            );
        });
    });
});
