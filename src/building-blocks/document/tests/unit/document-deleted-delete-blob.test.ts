import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../infrastructure/document-repository", () => ({
    documentRepository: {
        existsByBucketAndCloudName: vi.fn(),
    },
}));

vi.mock("../../../infrastructure/blob-storage", () => ({
    getBlobClient: vi.fn(),
}));

vi.mock("../../../infrastructure/logging", () => ({
    logger: { error: vi.fn() },
}));

import { getBlobClient } from "../../../infrastructure/blob-storage";
import { logger } from "../../../infrastructure/logging";
import { DocumentDeletedDeleteBlob } from "../../application/domain-event-handlers/document-deleted-delete-blob";
import { DocumentDeletedEvent } from "../../domain/domain-events";
import { documentRepository } from "../../infrastructure/document-repository";

const existsByBucketAndCloudNameMock = vi.mocked(
    documentRepository.existsByBucketAndCloudName,
);
const getBlobClientMock = vi.mocked(getBlobClient);
const loggerErrorMock = vi.mocked(logger.error);

beforeEach(() => {
    vi.clearAllMocks();
    existsByBucketAndCloudNameMock.mockResolvedValue(false);
});

describe("DocumentDeletedDeleteBlob.handle", () => {
    describe("failure", () => {
        it("logs the orphaned blob and rethrows when blob storage refuses the delete", async () => {
            // Arrange
            const bucket = "private";
            const cloudName = "019a0000-0000-7000-8000-000000000010";
            const storageError = new Error("storage unavailable");
            const deleteObject = vi.fn().mockRejectedValue(storageError);
            getBlobClientMock.mockReturnValue({
                deleteObject,
            } as unknown as ReturnType<typeof getBlobClient>);
            const event = DocumentDeletedEvent.create({
                documentId: "019a0000-0000-7000-8000-000000000011",
                bucket,
                cloudName,
            });

            // Act
            const handling = DocumentDeletedDeleteBlob.handle(event);

            // Assert
            await expect(handling).rejects.toBe(storageError);
            expect(deleteObject).toHaveBeenCalledWith({
                bucket: { name: bucket },
                key: cloudName,
            });
            expect(loggerErrorMock).toHaveBeenCalledWith(
                storageError,
                "document.deleted-delete-blob-failed",
                { bucket, cloudName },
            );
        });
    });
});
