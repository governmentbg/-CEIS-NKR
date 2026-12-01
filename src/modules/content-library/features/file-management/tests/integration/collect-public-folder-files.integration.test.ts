import { describe, expect, it } from "vitest";

import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemModerator } from "@/tests/integration/test-auth";
import { changeFileVisibilityAction } from "../../application/change-file-visibility/change-file-visibility.action";
import { collectPublicFolderFiles } from "../../application/collect-public-folder-files/collect-public-folder-files";
import { createFileEntryAction } from "../../application/create-file-entry/create-file-entry.action";
import { createFolder } from "./folder-initial-data-factory";

async function createFileEntry(folderId: string, name: string) {
    const { documentId } = await createPublicImageDocument({
        scopeId: folderId,
        name,
    });
    const result = await createFileEntryAction({
        concedentOrganizationId: null,
        documentId,
        name,
        parentFolderId: folderId,
    });
    if (!result.isSuccess) {
        throw new Error(
            "Expected createFileEntryAction to succeed in test setup",
        );
    }
    return { fileEntryId: result.value.fileEntryId, documentId };
}

async function createPublicFileEntry(folderId: string, name: string) {
    const { fileEntryId, documentId } = await createFileEntry(folderId, name);
    const visibilityResult = await changeFileVisibilityAction({
        concedentOrganizationId: null,
        fileEntryId,
        isPublic: true,
    });
    if (!visibilityResult.isSuccess) {
        throw new Error(
            "Expected changeFileVisibilityAction to succeed in test setup",
        );
    }
    return { fileEntryId, documentId };
}

describe("collectPublicFolderFiles", () => {
    describe("success", () => {
        it("includes an empty public subfolder as a directory entry", async () => {
            // Arrange
            const root = await createFolder({ name: "Root", isPublic: true });
            const emptySub = await createFolder({
                name: "Empty public subfolder",
                parentFolderId: root.id,
                isPublic: true,
            });

            // Act
            const entries = await collectPublicFolderFiles(root.id);

            // Assert
            expect(entries).toEqual([
                { type: "directory", relativePath: emptySub.name },
            ]);
        });

        it("includes only public files and public directories, and does not descend into a private subfolder", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const root = await createFolder({ name: "Root", isPublic: true });
            const publicFile = await createPublicFileEntry(
                root.id,
                "public.png",
            );
            await createFileEntry(root.id, "private.png");
            const publicSub = await createFolder({
                name: "Public subfolder",
                parentFolderId: root.id,
                isPublic: true,
            });
            const deepFile = await createPublicFileEntry(
                publicSub.id,
                "deep.png",
            );
            const privateSub = await createFolder({
                name: "Private subfolder",
                parentFolderId: root.id,
                isPublic: false,
            });
            // Left private: changeFileVisibilityAction refuses to publish a
            // file under a private parent folder, so this can only be a plain
            // file entry - which is exactly the state a private folder's
            // contents are always in.
            await createFileEntry(privateSub.id, "inside-private.png");

            // Act
            const entries = await collectPublicFolderFiles(root.id);

            // Assert
            expect(entries).toEqual(
                expect.arrayContaining([
                    {
                        type: "file",
                        documentId: publicFile.documentId,
                        relativePath: "public.png",
                    },
                    { type: "directory", relativePath: publicSub.name },
                    {
                        type: "file",
                        documentId: deepFile.documentId,
                        relativePath: `${publicSub.name}/deep.png`,
                    },
                ]),
            );
            expect(entries).toHaveLength(3);
        });
    });
});
