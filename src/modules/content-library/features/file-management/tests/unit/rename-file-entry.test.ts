import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { fileEntryRepositoryUpdateMock, documentRenameMock, writeLogMock } =
    vi.hoisted(() => ({
        fileEntryRepositoryUpdateMock: vi.fn(),
        documentRenameMock: vi.fn(),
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

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        rename: documentRenameMock,
    },
}));

vi.mock("../../infrastructure/file-entry-repository", () => ({
    fileEntryRepository: {
        update: fileEntryRepositoryUpdateMock,
    },
}));

import { renameFileEntry } from "../../application/rename-file-entry/rename-file-entry";
import { FileEntry } from "../../domain/file-entry";

const parentFolderId = createUuid();

function buildFileEntry(): FileEntry {
    const result = FileEntry.create({
        documentId: createUuid(),
        name: "Annex.pdf",
        parentFolderId,
    });
    expectSuccessResult(result);

    return result.value;
}

beforeEach(() => {
    vi.clearAllMocks();
    documentRenameMock.mockResolvedValue(success());
});

describe("renameFileEntry", () => {
    describe("success", () => {
        it("renames the entry, renames its document and logs the rename", async () => {
            // Arrange
            const fileEntry = buildFileEntry();
            const name = "Final";

            // Act
            const result = await renameFileEntry({ fileEntry, name });

            // Assert
            expectSuccessResult(result);
            expect(fileEntry.name).toBe(`${name}.pdf`);
            expect(fileEntryRepositoryUpdateMock).toHaveBeenCalledWith(
                fileEntry,
            );
            expect(documentRenameMock).toHaveBeenCalledWith(
                fileEntry.documentId,
                name,
            );
            expect(writeLogMock).toHaveBeenCalledWith({
                fileEntryId: fileEntry.id,
                name: `${name}.pdf`,
            });
        });
    });

    describe("failure", () => {
        it("returns the rename failure without touching the document when the name is blank", async () => {
            // Arrange
            const fileEntry = buildFileEntry();

            // Act
            const result = await renameFileEntry({ fileEntry, name: "  " });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(fileEntryRepositoryUpdateMock).not.toHaveBeenCalled();
            expect(documentRenameMock).not.toHaveBeenCalled();
        });

        it("returns the document failure without logging the rename", async () => {
            // Arrange
            const fileEntry = buildFileEntry();
            const rejection = failure({
                kind: failureKind.state,
                messageKeyword: str.contentLibrary.errors.fileNotFound,
            });
            documentRenameMock.mockResolvedValue(rejection);

            // Act
            const result = await renameFileEntry({ fileEntry, name: "Final" });

            // Assert
            expect(result).toBe(rejection);
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
