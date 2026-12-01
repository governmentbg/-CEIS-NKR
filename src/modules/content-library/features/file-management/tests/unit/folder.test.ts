import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import {
    type CreateFolderInput,
    Folder,
    FolderNameMaxLength,
    type FolderProps,
} from "../../domain/folder";
import { FolderType } from "../../domain/folder-type";

const NOW = new Date("2026-06-26T12:00:00.000Z");

const VALID_UUID_1 = "11111111-1111-7111-8111-111111111111";
const VALID_UUID_2 = "22222222-2222-7222-8222-222222222222";
const VALID_UUID_3 = "33333333-3333-7333-8333-333333333333";

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
});

afterEach(() => {
    vi.useRealTimers();
});

function buildCreateInput(
    overrides: Partial<CreateFolderInput> = {},
): CreateFolderInput {
    return {
        name: "My Folder",
        parentFolderId: null,
        type: FolderType.dynamic,
        ...overrides,
    };
}

function buildFolderProps(overrides: Partial<FolderProps> = {}): FolderProps {
    return {
        id: VALID_UUID_1,
        name: "My Folder",
        parentFolderId: null,
        type: FolderType.dynamic,
        isPublic: false,
        ...overrides,
    };
}

function buildFolder(overrides: Partial<FolderProps> = {}): Folder {
    return new Folder(buildFolderProps(overrides));
}

describe("Folder.create", () => {
    describe("success", () => {
        it("trims the name and creates a dynamic folder", () => {
            // Arrange
            const name = "My Folder";
            const input = buildCreateInput({ name: `  ${name}  ` });

            // Act
            const result = Folder.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.name).toBe(name);
            expect(result.value.type).toBe(FolderType.dynamic);
            expect(result.value.parentFolderId).toBeNull();
            expect(result.value.isPublic).toBe(false);
            expect(result.value.accesses).toHaveLength(0);
        });

        it("creates a system folder with a root FolderAccess for the organization", () => {
            // Arrange
            const organizationId = VALID_UUID_2;
            const input = buildCreateInput({
                type: FolderType.system,
                organizationId,
            });

            // Act
            const result = Folder.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.type).toBe(FolderType.system);
            expect(result.value.isPublic).toBe(true);
            expect(result.value.accesses).toHaveLength(1);
            expect(result.value.accesses[0]?.organizationId).toBe(
                organizationId,
            );
            expect(result.value.accesses[0]?.accessGivenBy).toBeNull();
            expect(result.value.accesses[0]?.accessGivenAt).toEqual(NOW);
        });

        it("accepts a valid parentFolderId", () => {
            // Arrange
            const parentFolderId = VALID_UUID_2;
            const input = buildCreateInput({ parentFolderId });

            // Act
            const result = Folder.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.parentFolderId).toBe(parentFolderId);
        });
    });

    describe("failure", () => {
        it("rejects an empty name", () => {
            // Arrange
            const input = buildCreateInput({ name: "   " });

            // Act
            const result = Folder.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects a name exceeding the maximum length", () => {
            // Arrange
            const input = buildCreateInput({
                name: "x".repeat(FolderNameMaxLength + 1),
            });

            // Act
            const result = Folder.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects an invalid parentFolderId", () => {
            // Arrange
            const input = buildCreateInput({ parentFolderId: "not-a-uuid" });

            // Act
            const result = Folder.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["parentFolderId"]] });
        });

        it("rejects a system folder without organizationId", () => {
            // Arrange
            const input = buildCreateInput({ type: FolderType.system });

            // Act
            const result = Folder.create(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["organizationId"]],
            });
        });
    });
});

describe("Folder.rename", () => {
    describe("success", () => {
        it("trims and updates the name", () => {
            // Arrange
            const folder = buildFolder({ name: "Old Name" });
            const newName = "New Name";

            // Act
            const result = folder.rename(`  ${newName}  `);

            // Assert
            expectSuccessResult(result);
            expect(folder.name).toBe(newName);
        });
    });

    describe("failure", () => {
        it("rejects an empty name", () => {
            // Arrange
            const folder = buildFolder();

            // Act
            const result = folder.rename("   ");

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects a name exceeding the maximum length", () => {
            // Arrange
            const folder = buildFolder();

            // Act
            const result = folder.rename("x".repeat(FolderNameMaxLength + 1));

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });
    });
});

describe("Folder.setPublic", () => {
    describe("success", () => {
        it("makes a private folder public", () => {
            // Arrange
            const folder = buildFolder({ isPublic: false });

            // Act
            const result = folder.setPublic(true);

            // Assert
            expectSuccessResult(result);
            expect(folder.isPublic).toBe(true);
        });

        it("makes a public folder private", () => {
            // Arrange
            const folder = buildFolder({ isPublic: true });

            // Act
            const result = folder.setPublic(false);

            // Assert
            expectSuccessResult(result);
            expect(folder.isPublic).toBe(false);
        });
    });
});

describe("Folder.grantAccess", () => {
    describe("success", () => {
        it("adds a new FolderAccess for the organization", () => {
            // Arrange
            const folder = buildFolder();
            const organizationId = VALID_UUID_2;
            const accessGivenBy = VALID_UUID_3;

            // Act
            const result = folder.grantAccess(organizationId, accessGivenBy);

            // Assert
            expectSuccessResult(result);
            expect(result.value.organizationId).toBe(organizationId);
            expect(result.value.accessGivenBy).toBe(accessGivenBy);
            expect(result.value.accessGivenAt).toEqual(NOW);
            expect(folder.accesses).toHaveLength(1);
        });
    });

    describe("failure", () => {
        it("rejects on a system folder", () => {
            // Arrange
            const folder = buildFolder({ type: FolderType.system });

            // Act
            const result = folder.grantAccess(VALID_UUID_2, VALID_UUID_3);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("rejects an invalid organizationId", () => {
            // Arrange
            const folder = buildFolder();

            // Act
            const result = folder.grantAccess("not-a-uuid", VALID_UUID_3);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["organizationId"]],
            });
        });

        it("rejects an invalid accessGivenBy", () => {
            // Arrange
            const folder = buildFolder();

            // Act
            const result = folder.grantAccess(VALID_UUID_2, "not-a-uuid");

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["accessGivenBy"]],
            });
        });

        it("rejects when access is already granted to the same organization", () => {
            // Arrange
            const organizationId = VALID_UUID_2;
            const folder = buildFolder({
                accesses: [
                    {
                        id: VALID_UUID_3,
                        folderId: VALID_UUID_1,
                        organizationId,
                        accessGivenBy: null,
                        accessGivenAt: NOW,
                    },
                ],
            });

            // Act
            const result = folder.grantAccess(organizationId, VALID_UUID_3);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("Folder.revokeAccess", () => {
    describe("success", () => {
        it("removes the access for the organization", () => {
            // Arrange
            const organizationId = VALID_UUID_2;
            const folder = buildFolder({
                accesses: [
                    {
                        id: VALID_UUID_3,
                        folderId: VALID_UUID_1,
                        organizationId,
                        accessGivenBy: null,
                        accessGivenAt: NOW,
                    },
                ],
            });

            // Act
            const result = folder.revokeAccess(organizationId);

            // Assert
            expectSuccessResult(result);
            expect(folder.accesses).toHaveLength(0);
        });
    });

    describe("failure", () => {
        it("rejects on a system folder", () => {
            // Arrange
            const folder = buildFolder({ type: FolderType.system });

            // Act
            const result = folder.revokeAccess(VALID_UUID_2);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("rejects when no access exists for the organization", () => {
            // Arrange
            const folder = buildFolder();

            // Act
            const result = folder.revokeAccess(VALID_UUID_2);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});

describe("Folder.create unknown folder type", () => {
    describe("failure", () => {
        it("rejects a folder type that is not one of the known types", () => {
            // Arrange
            const input = buildCreateInput({ type: "unknown" as FolderType });

            // Act
            const result = Folder.create(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["type"]],
            });
        });
    });
});
