import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const {
    fileEntryRepositoryUpdateMock,
    folderRepositoryLockPublicStatusMock,
    writeLogMock,
} = vi.hoisted(() => ({
    fileEntryRepositoryUpdateMock: vi.fn(),
    folderRepositoryLockPublicStatusMock: vi.fn(),
    writeLogMock: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/application-log")
    >()),
    prepareCurrentUserOperationLog: vi.fn(async () => writeLogMock),
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransaction: vi.fn(<T>(work: () => Promise<T>) => work()),
    }),
);

vi.mock("../../infrastructure/file-entry-repository", () => ({
    fileEntryRepository: {
        update: fileEntryRepositoryUpdateMock,
    },
}));

vi.mock("../../infrastructure/folder-repository", () => ({
    folderRepository: {
        lockPublicStatusById: folderRepositoryLockPublicStatusMock,
    },
}));

import { changeFileVisibility } from "../../application/change-file-visibility/change-file-visibility";

const parentFolderId = createUuid();
const fileEntryId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    folderRepositoryLockPublicStatusMock.mockResolvedValue(true);
});

describe("changeFileVisibility", () => {
    describe("failure", () => {
        it("returns the entity failure without persisting or logging when the visibility cannot be set", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.state,
                messageKeyword: str.contentLibrary.errors.fileNotFound,
            });
            const fileEntry = {
                id: fileEntryId,
                parentFolderId,
                setPublic: vi.fn(() => rejection),
            };

            // Act
            const result = await changeFileVisibility({
                fileEntry: fileEntry as never,
                isPublic: true,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.contentLibrary.errors.fileNotFound,
            );
            expect(folderRepositoryLockPublicStatusMock).toHaveBeenCalledWith(
                parentFolderId,
            );
            expect(fileEntry.setPublic).toHaveBeenCalledWith(true);
            expect(fileEntryRepositoryUpdateMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
