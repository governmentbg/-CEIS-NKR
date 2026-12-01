import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";

const { databaseClientMock } = vi.hoisted(() => ({
    databaseClientMock: {
        fileEntry: {
            findUnique: vi.fn(),
        },
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => databaseClientMock,
}));

import { fileEntryRepository } from "../../infrastructure/file-entry-repository";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("fileEntryRepository", () => {
    describe("success", () => {
        it("returns null when no file entry references the document", async () => {
            // Arrange
            const documentId = createUuid();
            databaseClientMock.fileEntry.findUnique.mockResolvedValue(null);

            // Act
            const fileEntry =
                await fileEntryRepository.findByDocumentId(documentId);

            // Assert
            expect(fileEntry).toBeNull();
            expect(
                databaseClientMock.fileEntry.findUnique,
            ).toHaveBeenCalledWith({
                where: { documentId },
            });
        });
    });
});
