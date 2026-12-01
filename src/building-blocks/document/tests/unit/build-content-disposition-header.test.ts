import { describe, expect, it } from "vitest";

import { buildContentDispositionHeader } from "../../application/build-content-disposition-header";

describe("buildContentDispositionHeader", () => {
    describe("success", () => {
        it("percent-encodes the RFC 5987 reserved characters in the encoded file name", () => {
            // Arrange
            const fileName = "Owner's report (final)*.pdf";

            // Act
            const result = buildContentDispositionHeader(fileName);

            // Assert
            expect(result).toBe(
                `attachment; filename="${fileName}"; filename*=UTF-8''Owner%27s%20report%20%28final%29%2A.pdf`,
            );
        });
    });
});
