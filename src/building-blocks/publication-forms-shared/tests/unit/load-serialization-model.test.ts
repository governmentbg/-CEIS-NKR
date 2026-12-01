import { describe, expect, it } from "vitest";

import { loadSerializationModel } from "../../application/providers/eforms/sdk/load-serialization-model";
import { goldenSdkVersion } from "./fixtures/golden-answers";

describe("loadSerializationModel", () => {
    describe("success", () => {
        it("returns the vendored serialization model for an sdk version", () => {
            // Arrange
            const vendoredSdkVersion = goldenSdkVersion;

            // Act
            const model = loadSerializationModel(vendoredSdkVersion);

            // Assert
            expect(model).toEqual({
                fields: expect.any(Object),
                nodes: expect.any(Object),
            });
        });

        it("returns null for an sdk version without a vendored serialization model", () => {
            // Arrange
            const unvendoredSdkVersion = "0.0.0";

            // Act
            const model = loadSerializationModel(unvendoredSdkVersion);

            // Assert
            expect(model).toBeNull();
        });
    });
});
