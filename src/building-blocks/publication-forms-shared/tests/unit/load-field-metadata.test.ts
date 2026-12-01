import { describe, expect, it } from "vitest";

import { loadFieldMetadata } from "../../application/providers/eforms/sdk/load-field-metadata";
import { goldenSdkVersion } from "./fixtures/golden-answers";

const noticeId = "19";
const vendoredFieldId = "OPT-300-Procedure-Buyer";
const vendoredFieldMetadata = {
    type: "id-ref",
    required: true,
    idSchemes: ["ORG"],
    pattern: "^ORG-\\d{4}$",
};

describe("loadFieldMetadata", () => {
    describe("success", () => {
        it("returns the metadata vendored for a field of a notice", () => {
            // Act
            const metadata = loadFieldMetadata(
                goldenSdkVersion,
                noticeId,
                vendoredFieldId,
            );

            // Assert
            expect(metadata).toEqual(vendoredFieldMetadata);
        });

        it("returns null for a field the notice does not vendor", () => {
            // Arrange
            const unknownFieldId = "BT-NOT-A-FIELD";

            // Act
            const metadata = loadFieldMetadata(
                goldenSdkVersion,
                noticeId,
                unknownFieldId,
            );

            // Assert
            expect(metadata).toBeNull();
        });

        it("returns null for a notice without vendored field metadata", () => {
            // Arrange
            const unknownNoticeId = "999";

            // Act
            const metadata = loadFieldMetadata(
                goldenSdkVersion,
                unknownNoticeId,
                vendoredFieldId,
            );

            // Assert
            expect(metadata).toBeNull();
        });
    });
});
