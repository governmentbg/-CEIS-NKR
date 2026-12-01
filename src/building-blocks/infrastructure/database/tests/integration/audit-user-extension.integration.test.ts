import { describe, expect, it } from "vitest";

import { FolderType } from "@/generated/prisma/client";
import {
    findSeededStateConcessionsRootFolder,
    findSeededSystemAdministrator,
    findSeededSystemModerator,
} from "@/tests/integration/test-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createUuid } from "../../../../domain/ids";
import { auditActorContext } from "../../audit-actor-context";
import { prisma } from "../../prisma";

async function arrangeFolderRows(count: number) {
    const [creator, editor, parentFolder] = await Promise.all([
        findSeededSystemAdministrator(),
        findSeededSystemModerator(),
        findSeededStateConcessionsRootFolder(),
    ]);
    const rows = Array.from({ length: count }, (_, index) => ({
        id: createUuid(),
        name: uniqueName(`Audit user folder ${index}`),
        parentFolderId: parentFolder.id,
        type: FolderType.dynamic,
        isPublic: false,
        createdByUserId: editor.id,
        updatedByUserId: editor.id,
    }));

    return { creator, editor, rows, ids: rows.map((row) => row.id) };
}

describe("createAuditUserExtension", () => {
    describe("success", () => {
        it("stamps the current actor on every row created by createMany", async () => {
            // Arrange
            const { creator, rows, ids } = await arrangeFolderRows(2);

            // Act
            await auditActorContext.runWithUserId(
                creator.id,
                async () => await prisma.folder.createMany({ data: rows }),
            );

            // Assert
            const folders = await prisma.folder.findMany({
                where: { id: { in: ids } },
            });
            expect(folders).toHaveLength(ids.length);
            for (const folder of folders) {
                expect(folder.createdByUserId).toBe(creator.id);
                expect(folder.updatedByUserId).toBe(creator.id);
            }
        });

        it("stamps the current actor as updater on every row matched by updateMany", async () => {
            // Arrange
            const { creator, editor, rows, ids } = await arrangeFolderRows(2);
            await auditActorContext.runWithUserId(
                creator.id,
                async () => await prisma.folder.createMany({ data: rows }),
            );

            // Act
            await auditActorContext.runWithUserId(
                editor.id,
                async () =>
                    await prisma.folder.updateMany({
                        data: { isPublic: true },
                        where: { id: { in: ids } },
                    }),
            );

            // Assert
            const folders = await prisma.folder.findMany({
                where: { id: { in: ids } },
            });
            expect(folders).toHaveLength(ids.length);
            for (const folder of folders) {
                expect(folder.createdByUserId).toBe(creator.id);
                expect(folder.updatedByUserId).toBe(editor.id);
            }
        });
    });
});
