import { describe, expect, it } from "vitest";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createUuid } from "../../../domain/ids";
import { failureKind } from "../../../domain/result";
import { createZipDownloadStream } from "../../application/create-zip-download-stream";
import { documentService } from "../../application/document-service";

async function readAll(stream: ReadableStream<Uint8Array>): Promise<Buffer> {
    return Buffer.from(await new Response(stream).arrayBuffer());
}

describe("createZipDownloadStream", () => {
    describe("success", () => {
        it("produces a zip stream containing file and directory entries", async () => {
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
            const result = await createZipDownloadStream([
                {
                    type: "file",
                    documentId: created.value.documentId,
                    relativePath: "fixture.png",
                },
                { type: "directory", relativePath: "Empty subfolder" },
            ]);

            // Assert
            expectSuccessResult(result);
            const bytes = await readAll(result.value);
            expect(bytes.subarray(0, 2).toString("latin1")).toBe("PK");
            expect(bytes.length).toBeGreaterThan(0);
        });

        it("produces a valid empty zip for no entries", async () => {
            // Act
            const result = await createZipDownloadStream([]);

            // Assert
            expectSuccessResult(result);
            const bytes = await readAll(result.value);
            expect(bytes.subarray(0, 2).toString("latin1")).toBe("PK");
        });
    });

    describe("failure", () => {
        it("returns a not-found failure when a file entry's document does not exist", async () => {
            // Arrange
            const missingDocumentId = createUuid();

            // Act
            const result = await createZipDownloadStream([
                {
                    type: "file",
                    documentId: missingDocumentId,
                    relativePath: "missing.png",
                },
            ]);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("returns a validation failure for a file entry with a parent-traversal segment", async () => {
            // Arrange
            const documentId = createUuid();

            // Act
            const result = await createZipDownloadStream([
                {
                    type: "file",
                    documentId,
                    relativePath: "folder/../../outside.png",
                },
            ]);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
        });

        it("returns a validation failure for a directory entry containing a backslash", async () => {
            // Act
            const result = await createZipDownloadStream([
                { type: "directory", relativePath: "folder\\evil" },
            ]);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
        });
    });
});
