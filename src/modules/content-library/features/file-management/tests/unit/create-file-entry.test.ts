import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { createFileEntryRepositoryMock, writeLogMock } = vi.hoisted(() => ({
    createFileEntryRepositoryMock: vi.fn(),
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
        create: createFileEntryRepositoryMock,
    },
}));

import { createFileEntry } from "../../application/create-file-entry/create-file-entry";

const documentId = createUuid();
const parentFolderId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
});

describe("createFileEntry", () => {
    describe("success", () => {
        it("persists the new file entry and logs its creation", async () => {
            // Arrange
            const name = "Annex 1.pdf";

            // Act
            const result = await createFileEntry({
                documentId,
                name,
                parentFolderId,
            });

            // Assert
            expectSuccessResult(result);
            const [persisted] = createFileEntryRepositoryMock.mock.calls[0];
            expect(persisted.id).toBe(result.value.fileEntryId);
            expect(persisted.name).toBe(name);
            expect(writeLogMock).toHaveBeenCalledWith({
                fileEntryId: result.value.fileEntryId,
                name,
                parentFolderId,
            });
        });
    });

    describe("failure", () => {
        it("returns the validation failure without persisting when the name is blank", async () => {
            // Arrange
            const blankName = "   ";

            // Act
            const result = await createFileEntry({
                documentId,
                name: blankName,
                parentFolderId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["name"]],
            });
            expect(createFileEntryRepositoryMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
