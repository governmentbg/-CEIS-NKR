import { describe, expect, it } from "vitest";

import { getFormSchema } from "../../application/catalog/get-form-schema";

describe("getFormSchema", () => {
    describe("failure", () => {
        it("rejects a form key no provider serves", async () => {
            // Arrange
            const formKey = "unknown:form";

            // Act
            const schemaPromise = getFormSchema(formKey, "v1");

            // Assert
            await expect(schemaPromise).rejects.toThrow(
                `No provider registered for form key "${formKey}".`,
            );
        });
    });
});
