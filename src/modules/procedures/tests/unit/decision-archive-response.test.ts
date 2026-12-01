import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";

const {
    createZipDownloadStreamMock,
    buildContentDispositionHeaderMock,
    loggerErrorMock,
} = vi.hoisted(() => ({
    createZipDownloadStreamMock: vi.fn(),
    buildContentDispositionHeaderMock: vi.fn(),
    loggerErrorMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/building-blocks/document", () => ({
    buildContentDispositionHeader: buildContentDispositionHeaderMock,
    createZipDownloadStream: createZipDownloadStreamMock,
}));
vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: { error: loggerErrorMock },
}));

const { toDecisionArchiveResponse } = await import(
    "../../decision-archive-response"
);

const entries = [
    {
        type: "file" as const,
        documentId: "decision-document-id",
        relativePath: "decision.pdf",
    },
];
const fileName = "decision-archive.zip";
const archive = { entries, fileName };
const zipStream = new ReadableStream();

beforeEach(() => {
    vi.clearAllMocks();
    createZipDownloadStreamMock.mockResolvedValue(success(zipStream));
    buildContentDispositionHeaderMock.mockReturnValue(
        `attachment; filename="${fileName}"`,
    );
});

describe("toDecisionArchiveResponse", () => {
    describe("success", () => {
        it("answers not found when the archive cannot be resolved", async () => {
            // Arrange
            const archiveFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });

            // Act
            const response = await toDecisionArchiveResponse(archiveFailure);

            // Assert
            expect(response.status).toBe(404);
            expect(createZipDownloadStreamMock).not.toHaveBeenCalled();
        });

        it("answers not found and logs the cause when the zip stream cannot be opened", async () => {
            // Arrange
            const streamError = failure({
                kind: failureKind.state,
                messageKeyword: str.core.validation.invalid,
            });
            createZipDownloadStreamMock.mockResolvedValue(streamError);

            // Act
            const response = await toDecisionArchiveResponse(success(archive));

            // Assert
            expect(response.status).toBe(404);
            expect(loggerErrorMock).toHaveBeenCalledWith(
                streamError.error,
                "procedures.decision.archive-stream-failed",
                { fileName },
            );
        });

        it("streams the archive as a zip download named after the archive", async () => {
            // Arrange
            const resolvedArchive = success(archive);

            // Act
            const response = await toDecisionArchiveResponse(resolvedArchive);

            // Assert
            expect(createZipDownloadStreamMock).toHaveBeenCalledWith(entries);
            expect(buildContentDispositionHeaderMock).toHaveBeenCalledWith(
                fileName,
            );
            expect(response.status).toBe(200);
            expect(response.headers.get("Content-Type")).toBe(
                "application/zip",
            );
            expect(response.headers.get("Content-Disposition")).toBe(
                `attachment; filename="${fileName}"`,
            );
            expect(loggerErrorMock).not.toHaveBeenCalled();
        });
    });
});
