import { describe, expect, it } from "vitest";

import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemModerator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createFileEntryAction } from "../../application/create-file-entry/create-file-entry.action";
import type { FolderTreeNode } from "../../application/get-folder-tree/get-folder-tree";
import { getFolderTree } from "../../application/get-folder-tree/get-folder-tree";
import { createFolder } from "./folder-initial-data-factory";

function findNode(
    nodes: readonly FolderTreeNode[],
    folderId: string,
): FolderTreeNode | undefined {
    for (const node of nodes) {
        if (node.id === folderId) {
            return node;
        }
        const found = findNode(node.children, folderId);
        if (found) {
            return found;
        }
    }
    return undefined;
}

describe("getFolderTree", () => {
    describe("success", () => {
        it("nests a subfolder under its parent folder", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const parent = await createFolder({
                name: uniqueName("Parent Folder"),
            });
            const child = await createFolder({
                name: uniqueName("Child Folder"),
                parentFolderId: parent.id,
            });

            // Act
            const result = await getFolderTree();

            // Assert
            const parentNode = findNode(result.folders, parent.id);
            expect(parentNode?.children.map((node) => node.id)).toContain(
                child.id,
            );
        });

        it("lists a folder's files", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const folder = await createFolder({
                name: uniqueName("Folder With File"),
            });
            const { documentId } = await createPublicImageDocument({
                scopeId: folder.id,
            });
            const fileEntryResult = await createFileEntryAction({
                concedentOrganizationId: null,
                documentId,
                name: "report.png",
                parentFolderId: folder.id,
            });
            if (!fileEntryResult.isSuccess) {
                throw new Error(
                    "Expected createFileEntryAction to succeed in test setup",
                );
            }

            // Act
            const result = await getFolderTree();

            // Assert
            const folderNode = findNode(result.folders, folder.id);
            expect(folderNode?.files.map((file) => file.id)).toContain(
                fileEntryResult.value.fileEntryId,
            );
        });
    });
});
