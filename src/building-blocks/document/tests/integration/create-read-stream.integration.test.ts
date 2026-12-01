import { describe, expect, it } from "vitest";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createUuid } from "../../../domain/ids";
import { failureKind } from "../../../domain/result";
import { documentService } from "../../application/document-service";

async function readAll(stream: NodeJS.ReadableStream): Promise<Buffer> {
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
        chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
}

describe("documentService.createReadStream", () => {
    describe("success", () => {
        it("returns a readable stream with content for an existing document", async () => {
            // Arrange
            const created = await documentService.createGeneratedDocument({
                body: Buffer.from("fixture content"),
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
            const result = await documentService.createReadStream(
                created.value.documentId,
            );

            // Assert
            expectSuccessResult(result);
            const bytes = await readAll(result.value.stream);
            expect(bytes.length).toBeGreaterThan(0);
        });
    });

    describe("failure", () => {
        it("returns a not-found failure for a document id that does not exist", async () => {
            // Arrange
            const documentId = createUuid();

            // Act
            const result = await documentService.createReadStream(documentId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});
