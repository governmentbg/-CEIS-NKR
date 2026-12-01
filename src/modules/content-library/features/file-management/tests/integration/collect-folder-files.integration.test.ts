import { describe, expect, it } from "vitest";

import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemModerator } from "@/tests/integration/test-auth";
import { collectFolderFiles } from "../../application/collect-folder-files/collect-folder-files";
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
    return { documentId };
}

describe("collectFolderFiles", () => {
    describe("success", () => {
        it("returns an empty array for a folder with no descendants", async () => {
            // Arrange
            const folder = await createFolder({ name: "Empty root" });

            // Act
            const entries = await collectFolderFiles(folder.id);

            // Assert
            expect(entries).toEqual([]);
        });

        it("includes files and directory entries for nested folders, including empty ones", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const root = await createFolder({ name: "Root" });
            const emptySub = await createFolder({
                name: "Empty subfolder",
                parentFolderId: root.id,
            });
            const sub = await createFolder({
                name: "Subfolder",
                parentFolderId: root.id,
            });
            const emptyGrandchild = await createFolder({
                name: "Empty grandchild",
                parentFolderId: sub.id,
            });
            const rootFile = await createFileEntry(root.id, "root-file.png");
            const subFile = await createFileEntry(sub.id, "sub-file.png");

            // Act
            const entries = await collectFolderFiles(root.id);

            // Assert
            expect(entries).toEqual(
                expect.arrayContaining([
                    {
                        type: "file",
                        documentId: rootFile.documentId,
                        relativePath: "root-file.png",
                    },
                    { type: "directory", relativePath: emptySub.name },
                    { type: "directory", relativePath: sub.name },
                    {
                        type: "file",
                        documentId: subFile.documentId,
                        relativePath: `${sub.name}/sub-file.png`,
                    },
                    {
                        type: "directory",
                        relativePath: `${sub.name}/${emptyGrandchild.name}`,
                    },
                ]),
            );
            expect(entries).toHaveLength(5);
        });

        it("includes private folders and files, since this variant does not filter by visibility", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const root = await createFolder({ name: "Root", isPublic: true });
            const privateSub = await createFolder({
                name: "Private subfolder",
                parentFolderId: root.id,
                isPublic: false,
            });
            const privateFile = await createFileEntry(
                privateSub.id,
                "private.png",
            );

            // Act
            const entries = await collectFolderFiles(root.id);

            // Assert
            expect(entries).toEqual([
                { type: "directory", relativePath: privateSub.name },
                {
                    type: "file",
                    documentId: privateFile.documentId,
                    relativePath: `${privateSub.name}/private.png`,
                },
            ]);
        });
    });
});
