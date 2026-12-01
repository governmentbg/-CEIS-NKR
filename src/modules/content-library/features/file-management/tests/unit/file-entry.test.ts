import { describe, expect, it } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import {
    type CreateFileEntryInput,
    FileEntry,
    FileEntryNameMaxLength,
} from "../../domain/file-entry";

const VALID_UUID_1 = "11111111-1111-7111-8111-111111111111";
const VALID_UUID_2 = "22222222-2222-7222-8222-222222222222";

function buildCreateInput(
    overrides: Partial<CreateFileEntryInput> = {},
): CreateFileEntryInput {
    return {
        documentId: VALID_UUID_1,
        name: "My File.pdf",
        parentFolderId: VALID_UUID_2,
        ...overrides,
    };
}

describe("FileEntry.create", () => {
    describe("success", () => {
        it("creates with valid documentId, name, and parentFolderId", () => {
            // Arrange
            const documentId = VALID_UUID_1;
            const name = "My File.pdf";
            const parentFolderId = VALID_UUID_2;
            const input = buildCreateInput({
                documentId,
                name,
                parentFolderId,
            });

            // Act
            const result = FileEntry.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.id).toBeTruthy();
            expect(result.value.documentId).toBe(documentId);
            expect(result.value.name).toBe(name);
            expect(result.value.parentFolderId).toBe(parentFolderId);
            expect(result.value.isPublic).toBe(false);
        });

        it("trims whitespace around the name", () => {
            // Arrange
            const input = buildCreateInput({ name: "  My File.pdf  " });

            // Act
            const result = FileEntry.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.name).toBe("My File.pdf");
        });
    });

    describe("failure", () => {
        it("rejects a missing documentId", () => {
            // Arrange
            const input = buildCreateInput({ documentId: "not-a-uuid" });

            // Act
            const result = FileEntry.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["documentId"]] });
        });

        it("rejects an empty name", () => {
            // Arrange
            const input = buildCreateInput({ name: "   " });

            // Act
            const result = FileEntry.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects a name longer than the max length", () => {
            // Arrange
            const input = buildCreateInput({
                name: "a".repeat(FileEntryNameMaxLength + 1),
            });

            // Act
            const result = FileEntry.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects a missing parentFolderId", () => {
            // Arrange
            const input = buildCreateInput({ parentFolderId: "not-a-uuid" });

            // Act
            const result = FileEntry.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["parentFolderId"]] });
        });
    });
});

describe("FileEntry.rename", () => {
    describe("success", () => {
        it("trims the base name and keeps the existing extension", () => {
            // Arrange
            const fileEntry = buildFileEntry({ name: "Old Name.pdf" });

            // Act
            const result = fileEntry.rename("  New Name  ");

            // Assert
            expectSuccessResult(result);
            expect(fileEntry.name).toBe("New Name.pdf");
        });

        it("treats a base name containing a dot literally instead of re-splitting it", () => {
            // Arrange
            const fileEntry = buildFileEntry({ name: "Old Name.pdf" });

            // Act
            const result = fileEntry.rename("Weird.Name");

            // Assert
            expectSuccessResult(result);
            expect(fileEntry.name).toBe("Weird.Name.pdf");
        });
    });

    describe("failure", () => {
        it("rejects an empty name", () => {
            // Arrange
            const fileEntry = buildFileEntry();

            // Act
            const result = fileEntry.rename("   ");

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects a name exceeding the maximum length", () => {
            // Arrange
            const fileEntry = buildFileEntry();

            // Act
            const result = fileEntry.rename(
                "x".repeat(FileEntryNameMaxLength + 1),
            );

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects a base name that fits alone but exceeds the maximum length once the existing extension is appended", () => {
            // Arrange
            const fileEntry = buildFileEntry({ name: "Old Name.pdf" });
            const baseName = "x".repeat(FileEntryNameMaxLength - 2);

            // Act
            const result = fileEntry.rename(baseName);

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });
    });
});

describe("FileEntry.setPublic", () => {
    describe("success", () => {
        it("makes a private file public", () => {
            // Arrange
            const fileEntry = buildFileEntry();

            // Act
            const result = fileEntry.setPublic(true);

            // Assert
            expectSuccessResult(result);
            expect(fileEntry.isPublic).toBe(true);
        });

        it("makes a public file private", () => {
            // Arrange
            const fileEntry = buildFileEntry();
            fileEntry.setPublic(true);

            // Act
            const result = fileEntry.setPublic(false);

            // Assert
            expectSuccessResult(result);
            expect(fileEntry.isPublic).toBe(false);
        });
    });
});

function buildFileEntry(
    overrides: Partial<CreateFileEntryInput> = {},
): FileEntry {
    const result = FileEntry.create(buildCreateInput(overrides));
    if (!result.isSuccess) {
        throw new Error("Expected FileEntry.create to succeed in test setup");
    }
    return result.value;
}

describe("FileEntry.rename of a file without an extension", () => {
    describe("success", () => {
        it("uses the new base name as the whole file name", () => {
            // Arrange
            const createResult = FileEntry.create({
                documentId: VALID_UUID_1,
                name: "README",
                parentFolderId: VALID_UUID_2,
            });
            expectSuccessResult(createResult);
            const entry = createResult.value;

            // Act
            const result = entry.rename("NOTES");

            // Assert
            expectSuccessResult(result);
            expect(entry.name).toBe("NOTES");
        });
    });
});
