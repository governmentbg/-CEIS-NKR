import { describe, expect, it } from "vitest";
import { expectFailureResult } from "@/tests/default-assertions";
import { keywords } from "../../../domain/domain-keywords";
import { failureKind } from "../../../domain/result";
import { getFormPageLayout } from "../../application/catalog/get-form-page-layout";
import { BgPublicationFormKey } from "../../domain/bg-form-keys";
import type { PublicationFormSchema } from "../../domain/publication-form-schema";

describe("getFormPageLayout", () => {
    describe("failure", () => {
        it("rejects a provider layout whose pages do not resolve to the schema's sections", () => {
            // Arrange
            const schema: PublicationFormSchema = {
                formKey: BgPublicationFormKey.ProcedureOpeningNotice,
                providerVersion: "v1",
                sections: [],
                nodes: {},
            };

            // Act
            const result = getFormPageLayout(schema);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.invalid,
            );
            expect(result.error.resource).toBe(schema.formKey);
        });
    });
});
