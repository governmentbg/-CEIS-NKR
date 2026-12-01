import { Readable } from "node:stream";

import { ZipArchive } from "archiver";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../application/document-service", () => ({
    documentService: {
        createReadStream: vi.fn(),
    },
}));

import { expectSuccessResult } from "@/tests/default-assertions";
import { str } from "../../../application/localization/keywords";
import { failure, failureKind, success } from "../../../domain/result";
import { createZipDownloadStream } from "../../application/create-zip-download-stream";
import { documentService } from "../../application/document-service";

const createReadStreamMock = vi.mocked(documentService.createReadStream);

beforeEach(() => {
    vi.clearAllMocks();
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("createZipDownloadStream", () => {
    describe("success", () => {
        it("returns the download stream without an unhandled rejection when finalizing the archive fails", async () => {
            // Arrange
            const finalizeSpy = vi
                .spyOn(ZipArchive.prototype, "finalize")
                .mockRejectedValue(new Error("archive aborted"));

            // Act
            const result = await createZipDownloadStream([
                { type: "directory", relativePath: "documents" },
            ]);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toBeInstanceOf(ReadableStream);
            expect(finalizeSpy).toHaveBeenCalledTimes(1);
            await expect(finalizeSpy.mock.results[0].value).rejects.toThrow(
                "archive aborted",
            );
        });
    });

    describe("failure", () => {
        it("destroys the streams already opened when another file cannot be opened", async () => {
            // Arrange
            const openedStream = Readable.from(["contract"]);
            const notFoundResult = failure({
                kind: failureKind.notFound,
                messageKeyword: str.core.documents.invalid,
                resource: "document",
            });
            createReadStreamMock
                .mockResolvedValueOnce(success({ stream: openedStream }))
                .mockResolvedValueOnce(notFoundResult);

            // Act
            const result = await createZipDownloadStream([
                {
                    type: "file",
                    documentId: "opened-document",
                    relativePath: "contract.pdf",
                },
                {
                    type: "file",
                    documentId: "missing-document",
                    relativePath: "annex.pdf",
                },
            ]);

            // Assert
            expect(result).toBe(notFoundResult);
            expect(openedStream.destroyed).toBe(true);
        });
    });
});
