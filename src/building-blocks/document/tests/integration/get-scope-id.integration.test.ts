import { describe, expect, it } from "vitest";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createUuid } from "../../../domain/ids";
import { failureKind, type SuccessResult } from "../../../domain/result";
import { documentService } from "../../application/document-service";

describe("documentService.getScopeId", () => {
    describe("success", () => {
        it("returns the scopeId of an existing document", async () => {
            // Arrange
            const scopeId = createUuid();
            const created = await documentService.createGeneratedDocument({
                body: Buffer.from("test"),
                contentType: "image/png",
                name: "fixture.png",
                scopeId,
            });
            if (!created.isSuccess) {
                throw new Error(
                    "Expected createGeneratedDocument to succeed in test setup",
                );
            }

            // Act
            const result = await documentService.getScopeId(
                created.value.documentId,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value).toBe(scopeId);
        });

        it("returns null for a document with no scope", async () => {
            // Arrange
            const created = await documentService.createGeneratedDocument({
                body: Buffer.from("test"),
                contentType: "image/png",
                name: "fixture.png",
                scopeId: null,
            });
            if (!created.isSuccess) {
                throw new Error(
                    "Expected createGeneratedDocument to succeed in test setup",
                );
            }

            // Act
            const result = await documentService.getScopeId(
                created.value.documentId,
            );

            // Assert
            expect(result.isSuccess).toBeTruthy();
            expect((result as SuccessResult<string | null>).value).toBe(null);
        });
    });

    describe("failure", () => {
        it("returns a not-found failure for a document id that does not exist", async () => {
            // Arrange
            const documentId = createUuid();

            // Act
            const result = await documentService.getScopeId(documentId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});
