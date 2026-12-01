import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ConcedentRootFolderEntry } from "../../domain/concedent-root-folder-entry";
import {
    ConcedentRootFolders,
    type ConcedentRootFoldersProps,
} from "../../domain/concedent-root-folders";

const VALID_UUID_1 = "11111111-1111-7111-8111-111111111111";
const VALID_UUID_2 = "22222222-2222-7222-8222-222222222222";
const VALID_UUID_3 = "33333333-3333-7333-8333-333333333333";

function buildConcedentRootFolders(
    overrides: Partial<ConcedentRootFoldersProps> = {},
): ConcedentRootFolders {
    return new ConcedentRootFolders({
        id: VALID_UUID_1,
        concedentOrganizationId: VALID_UUID_2,
        entries: [],
        ...overrides,
    });
}

describe("ConcedentRootFolders.create", () => {
    describe("success", () => {
        it("creates with a valid concedentOrganizationId", () => {
            // Arrange
            const concedentOrganizationId = VALID_UUID_1;
            const folderIds = [VALID_UUID_2];

            // Act
            const result = ConcedentRootFolders.create({
                concedentOrganizationId,
                folderIds,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.id).toBeTruthy();
            expect(result.value.concedentOrganizationId).toBe(
                concedentOrganizationId,
            );
            expect(result.value.entries).toHaveLength(1);
            expect(result.value.entries[0]?.folderId).toBe(folderIds[0]);
        });
    });

    describe("failure", () => {
        it("rejects a missing concedentOrganizationId", () => {
            // Arrange
            const concedentOrganizationId = "not-a-uuid";
            const folderIds = [VALID_UUID_3];

            // Act
            const result = ConcedentRootFolders.create({
                concedentOrganizationId,
                folderIds,
            });

            // Assert
            expectFailureResult(result, {
                issuePaths: [["concedentOrganizationId"]],
            });
        });
    });

    describe("failure", () => {
        it("rejects invalid folderId", () => {
            // Arrange
            const concedentOrganizationId = VALID_UUID_2;
            const folderIds = ["not-a-uuid"];

            // Act
            const result = ConcedentRootFolders.create({
                concedentOrganizationId,
                folderIds,
            });

            // Assert
            expectFailureResult(result, {
                issuePaths: [["folderId"]],
            });
        });
    });
});

describe("ConcedentRootFolders.addFolder", () => {
    describe("success", () => {
        it("adds a new folder entry", () => {
            // Arrange
            const concedentRootFolders = buildConcedentRootFolders();
            const folderId = VALID_UUID_3;

            // Act
            const result = concedentRootFolders.addFolder(folderId);

            // Assert
            expectSuccessResult(result);
            expect(concedentRootFolders.entries).toHaveLength(1);
            expect(concedentRootFolders.entries[0]?.folderId).toBe(folderId);
        });
    });

    describe("failure", () => {
        it("rejects an invalid folderId", () => {
            // Arrange
            const concedentRootFolders = buildConcedentRootFolders();

            // Act
            const result = concedentRootFolders.addFolder("not-a-uuid");

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
        });

        it("rejects when the folder is already a concedent root", () => {
            // Arrange
            const folderId = VALID_UUID_3;
            const concedentRootFolders = buildConcedentRootFolders();
            concedentRootFolders.addFolder(folderId);

            // Act
            const result = concedentRootFolders.addFolder(folderId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("ConcedentRootFolders.removeFolder", () => {
    describe("success", () => {
        it("removes the folder entry", () => {
            // Arrange
            const folderId = VALID_UUID_3;
            const entryResult = ConcedentRootFolderEntry.create({
                concedentRootFoldersId: VALID_UUID_1,
                folderId,
            });
            expectSuccessResult(entryResult);
            const concedentRootFolders = buildConcedentRootFolders({
                entries: [entryResult.value],
            });

            // Act
            const result = concedentRootFolders.removeFolder(folderId);

            // Assert
            expectSuccessResult(result);
            expect(concedentRootFolders.entries).toHaveLength(0);
        });
    });

    describe("failure", () => {
        it("rejects when the folder is not found", () => {
            // Arrange
            const concedentRootFolders = buildConcedentRootFolders();

            // Act
            const result = concedentRootFolders.removeFolder(VALID_UUID_3);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});

describe("ConcedentRootFolders edge cases", () => {
    describe("success", () => {
        it("starts with no entries when reconstituted without any", () => {
            // Arrange
            const props = {
                id: VALID_UUID_1,
                concedentOrganizationId: VALID_UUID_2,
            };

            // Act
            const concedentRootFolders = new ConcedentRootFolders(
                props as never,
            );

            // Assert
            expect(concedentRootFolders.entries).toEqual([]);
        });
    });

    describe("failure", () => {
        it("rejects a create request that lists the same folder twice", () => {
            // Arrange
            const input = {
                concedentOrganizationId: VALID_UUID_2,
                folderIds: [VALID_UUID_3, VALID_UUID_3],
            };

            // Act
            const result = ConcedentRootFolders.create(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("rejects removing a folder whose id is not a valid identifier", () => {
            // Arrange
            const concedentRootFolders = buildConcedentRootFolders();

            // Act
            const result = concedentRootFolders.removeFolder("not-a-uuid");

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["folderId"]],
            });
        });
    });
});
