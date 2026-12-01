import { describe, expect, it } from "vitest";

import {
    CultureType,
    FolderType,
    SubscriptionFilterType,
} from "@/generated/prisma/client";
import { auditTestingRepository } from "@/tests/integration/audit-testing-repository";
import {
    findSeededStateConcessionsRootFolder,
    findSeededSystemAdministrator,
    findSeededSystemAdminOrganization,
} from "@/tests/integration/test-repository";
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";

import { createUuid } from "../../../../domain/ids";
import { auditActorContext } from "../../audit-actor-context";
import { prisma } from "../../prisma";
import { executeInTransaction, getDatabaseClient } from "../../unit-of-work";

const folderEntityName = "Folder";
const procedureEntityName = "Procedure";
const subscriptionConfirmationEntityName = "SubscriptionConfirmation";

function buildSubscriptionConfirmation(actorId: string) {
    return {
        id: createUuid(),
        email: uniqueEmail("audit-extension"),
        locale: CultureType.bg,
        type: SubscriptionFilterType.NEW_PROCEDURES,
        filter: { regions: ["Sofia"], sectors: ["energy"] },
        canonicalFilterKey: uniqueName("audit-extension-filter"),
        codeHash: uniqueName("audit-extension-code-hash"),
        sentAt: new Date(),
        createdByUserId: actorId,
        updatedByUserId: actorId,
    };
}

function changedProperties(changes: unknown): string[] {
    return (changes as { property: string }[])
        .map((change) => change.property)
        .sort();
}

async function arrangeFolderRows(count: number) {
    const [actor, parentFolder] = await Promise.all([
        findSeededSystemAdministrator(),
        findSeededStateConcessionsRootFolder(),
    ]);
    const rows = Array.from({ length: count }, (_, index) => ({
        id: createUuid(),
        name: uniqueName(`Bulk audit folder ${index}`),
        parentFolderId: parentFolder.id,
        type: FolderType.dynamic,
        isPublic: false,
        createdByUserId: actor.id,
        updatedByUserId: actor.id,
    }));

    return { actor, rows, ids: rows.map((row) => row.id) };
}

async function createFolders(count: number) {
    const arranged = await arrangeFolderRows(count);
    await prisma.folder.createMany({ data: arranged.rows });

    return arranged;
}

function findChange(
    changes: unknown,
    property: string,
): { previousValue: unknown; newValue: unknown } | undefined {
    return (
        changes as {
            property: string;
            previousValue: unknown;
            newValue: unknown;
        }[]
    ).find((change) => change.property === property);
}

async function waitForQueryBlockedOnRowLock() {
    for (let attempt = 0; attempt < 250; attempt++) {
        const [{ blockedQueries }] = await prisma.$queryRaw<
            { blockedQueries: number }[]
        >`SELECT count(*)::int AS "blockedQueries" FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;

        if (blockedQueries > 0) {
            return;
        }

        await new Promise((resolve) => setTimeout(resolve, 20));
    }

    throw new Error("The bulk write never blocked on the locked row.");
}

// Holds the folder's row lock with an uncommitted publish, so the bulk write
// reads the row as unpublished and then blocks; once the publish commits, the
// bulk write re-checks its filter against the published row.
async function raceWithConcurrentPublish<T>(
    folderId: string,
    bulkWrite: () => PromiseLike<T>,
): Promise<T> {
    let markRowLocked!: () => void;
    let releaseRowLock!: () => void;
    const rowLocked = new Promise<void>((resolve) => {
        markRowLocked = resolve;
    });
    const rowLockReleased = new Promise<void>((resolve) => {
        releaseRowLock = resolve;
    });

    const concurrentPublish = executeInTransaction(async () => {
        await getDatabaseClient().folder.update({
            data: { isPublic: true },
            where: { id: folderId },
        });
        markRowLocked();
        await rowLockReleased;
    });
    await rowLocked;

    const bulkWriteResult = Promise.resolve(bulkWrite());
    await waitForQueryBlockedOnRowLock();
    releaseRowLock();
    await concurrentPublish;

    return bulkWriteResult;
}

describe("createAuditExtension", () => {
    describe("success", () => {
        it("writes an INSERT audit entry with a redacted snapshot for create", async () => {
            // Arrange
            const actor = await findSeededSystemAdministrator();
            const confirmation = buildSubscriptionConfirmation(actor.id);

            // Act
            await auditActorContext.runWithUserId(
                actor.id,
                async () =>
                    await prisma.subscriptionConfirmation.create({
                        data: confirmation,
                    }),
            );

            // Assert
            const [entry] = await auditTestingRepository.findEntries(
                subscriptionConfirmationEntityName,
                [confirmation.id],
            );
            expect(entry.action).toBe("INSERT");
            expect(entry.executedByUserId).toBe(actor.id);
            expect(findChange(entry.changes, "email")).toEqual({
                property: "email",
                previousValue: null,
                newValue: confirmation.email,
            });
            expect(findChange(entry.changes, "codeHash")).toEqual({
                property: "codeHash",
                previousValue: null,
                newValue: "[REDACTED]",
            });
        });

        it("records only the changed properties for update, ignoring an unchanged Json column", async () => {
            // Arrange
            const actor = await findSeededSystemAdministrator();
            const confirmation = buildSubscriptionConfirmation(actor.id);
            const attemptCount = 3;
            await auditActorContext.runWithUserId(
                actor.id,
                async () =>
                    await prisma.subscriptionConfirmation.create({
                        data: confirmation,
                    }),
            );

            // Act
            await auditActorContext.runWithUserId(
                actor.id,
                async () =>
                    await prisma.subscriptionConfirmation.update({
                        data: { attemptCount, filter: confirmation.filter },
                        where: { id: confirmation.id },
                    }),
            );

            // Assert
            const entries = await auditTestingRepository.findEntries(
                subscriptionConfirmationEntityName,
                [confirmation.id],
            );
            const updateEntry = entries.find(
                (entry) => entry.action === "UPDATE",
            );
            expect(changedProperties(updateEntry?.changes)).toEqual([
                "attemptCount",
                "updatedAt",
            ]);
            expect(findChange(updateEntry?.changes, "attemptCount")).toEqual({
                property: "attemptCount",
                previousValue: 0,
                newValue: attemptCount,
            });
        });

        it("records upsert as INSERT when the row is missing and as UPDATE when it exists", async () => {
            // Arrange
            const actor = await findSeededSystemAdministrator();
            const confirmation = buildSubscriptionConfirmation(actor.id);
            const upsertConfirmation = () =>
                prisma.subscriptionConfirmation.upsert({
                    create: confirmation,
                    update: { lastSendFailed: true },
                    where: { id: confirmation.id },
                });

            // Act
            await upsertConfirmation();
            await upsertConfirmation();

            // Assert
            const entries = await auditTestingRepository.findEntries(
                subscriptionConfirmationEntityName,
                [confirmation.id],
            );
            expect(entries.map((entry) => entry.action).sort()).toEqual([
                "INSERT",
                "UPDATE",
            ]);
        });

        it("writes a DELETE audit entry with the removed values for delete", async () => {
            // Arrange
            const actor = await findSeededSystemAdministrator();
            const confirmation = buildSubscriptionConfirmation(actor.id);
            await prisma.subscriptionConfirmation.create({
                data: confirmation,
            });

            // Act
            await prisma.subscriptionConfirmation.delete({
                where: { id: confirmation.id },
            });

            // Assert
            const entries = await auditTestingRepository.findEntries(
                subscriptionConfirmationEntityName,
                [confirmation.id],
            );
            const deleteEntry = entries.find(
                (entry) => entry.action === "DELETE",
            );
            expect(findChange(deleteEntry?.changes, "email")).toEqual({
                property: "email",
                previousValue: confirmation.email,
                newValue: null,
            });
        });

        it("records a change from a non-finite float to null for update", async () => {
            // Arrange
            const [actor, organization] = await Promise.all([
                findSeededSystemAdministrator(),
                findSeededSystemAdminOrganization(),
            ]);
            const procedureId = createUuid();
            await prisma.procedure.create({
                data: {
                    id: procedureId,
                    concedentOrganizationId: organization.id,
                    concessionName: uniqueName("Audit non-finite float"),
                    concedentName: "Кмет на община Тестово",
                    isAboveEuropeanThreshold: false,
                    constructionSubTypes: [],
                    servicesSubTypes: [],
                    cpvAdditional: [],
                    createdByUserId: actor.id,
                    updatedByUserId: actor.id,
                },
            });
            await prisma.$executeRaw`UPDATE "procedure" SET "geoLat" = 'NaN' WHERE "id" = ${procedureId}::uuid`;

            // Act
            await prisma.procedure.update({
                data: { geoLat: null },
                where: { id: procedureId },
            });

            // Assert
            const entries = await auditTestingRepository.findEntries(
                procedureEntityName,
                [procedureId],
            );
            const updateEntry = entries.find(
                (entry) => entry.action === "UPDATE",
            );
            expect(findChange(updateEntry?.changes, "geoLat")).toEqual({
                property: "geoLat",
                previousValue: "NaN",
                newValue: null,
            });
        });

        it("writes an INSERT audit entry per row created by createMany", async () => {
            // Arrange
            const { actor, rows, ids } = await arrangeFolderRows(2);

            // Act
            await auditActorContext.runWithUserId(
                actor.id,
                async () => await prisma.folder.createMany({ data: rows }),
            );

            // Assert
            const entries = await auditTestingRepository.findEntries(
                folderEntityName,
                ids,
            );
            expect(entries.map((entry) => entry.entityId).sort()).toEqual(
                [...ids].sort(),
            );
            for (const entry of entries) {
                const row = rows.find(
                    (candidate) => candidate.id === entry.entityId,
                );
                expect(entry.action).toBe("INSERT");
                expect(entry.executedByUserId).toBe(actor.id);
                expect(findChange(entry.changes, "name")).toEqual({
                    property: "name",
                    previousValue: null,
                    newValue: row?.name,
                });
            }
        });

        it("writes an UPDATE audit entry with the changed values per row matched by updateMany", async () => {
            // Arrange
            const { actor, ids } = await createFolders(3);
            const updatedIds = ids.slice(0, 2);
            const untouchedId = ids[2];

            // Act
            await auditActorContext.runWithUserId(
                actor.id,
                async () =>
                    await prisma.folder.updateMany({
                        data: { isPublic: true },
                        where: { id: { in: updatedIds } },
                    }),
            );

            // Assert
            const entries = await auditTestingRepository.findEntries(
                folderEntityName,
                ids,
            );
            const updateEntries = entries.filter(
                (entry) => entry.action === "UPDATE",
            );
            expect(updateEntries.map((entry) => entry.entityId).sort()).toEqual(
                [...updatedIds].sort(),
            );
            expect(
                updateEntries.some((entry) => entry.entityId === untouchedId),
            ).toBe(false);
            for (const entry of updateEntries) {
                expect(entry.executedByUserId).toBe(actor.id);
                expect(findChange(entry.changes, "isPublic")).toEqual({
                    property: "isPublic",
                    previousValue: false,
                    newValue: true,
                });
            }
        });

        it("writes a DELETE audit entry with the removed values per row matched by deleteMany", async () => {
            // Arrange
            const { actor, rows, ids } = await createFolders(2);

            // Act
            await auditActorContext.runWithUserId(
                actor.id,
                async () =>
                    await prisma.folder.deleteMany({
                        where: { id: { in: ids } },
                    }),
            );

            // Assert
            const entries = await auditTestingRepository.findEntries(
                folderEntityName,
                ids,
            );
            const deleteEntries = entries.filter(
                (entry) => entry.action === "DELETE",
            );
            expect(deleteEntries.map((entry) => entry.entityId).sort()).toEqual(
                [...ids].sort(),
            );
            for (const entry of deleteEntries) {
                const row = rows.find(
                    (candidate) => candidate.id === entry.entityId,
                );
                expect(findChange(entry.changes, "name")).toEqual({
                    property: "name",
                    previousValue: row?.name,
                    newValue: null,
                });
            }
        });

        it("audits only the rows a limited deleteMany removes", async () => {
            // Arrange
            const { ids } = await createFolders(3);
            const limit = 2;

            // Act
            const { count } = await prisma.folder.deleteMany({
                where: { id: { in: ids } },
                limit,
            });

            // Assert
            const [remainingFolders, deletedIds] = await Promise.all([
                prisma.folder.findMany({ where: { id: { in: ids } } }),
                auditTestingRepository.findDeletedEntityIds(
                    folderEntityName,
                    ids,
                ),
            ]);
            const remainingIds = remainingFolders.map((folder) => folder.id);
            expect(count).toBe(limit);
            expect(deletedIds.sort()).toEqual(
                ids.filter((id) => !remainingIds.includes(id)).sort(),
            );
        });

        it("writes a single UPDATE audit entry per row for updateMany inside a transaction", async () => {
            // Arrange
            const { ids } = await createFolders(2);

            // Act
            await executeInTransaction(
                async () =>
                    await getDatabaseClient().folder.updateMany({
                        data: { isPublic: true },
                        where: { id: { in: ids } },
                    }),
            );

            // Assert
            const entries = await auditTestingRepository.findEntries(
                folderEntityName,
                ids,
            );
            const updatedIds = entries
                .filter((entry) => entry.action === "UPDATE")
                .map((entry) => entry.entityId);
            expect(updatedIds.sort()).toEqual([...ids].sort());
        });

        it("audits only the concurrent write when it makes a row stop matching the updateMany filter", async () => {
            // Arrange
            const { rows, ids } = await createFolders(1);
            const [folder] = rows;
            const renamedName = uniqueName("Bulk audit renamed folder");

            // Act
            const { count } = await raceWithConcurrentPublish(folder.id, () =>
                prisma.folder.updateMany({
                    data: { name: renamedName },
                    where: { id: folder.id, isPublic: false },
                }),
            );

            // Assert
            const [storedFolder, entries] = await Promise.all([
                prisma.folder.findUniqueOrThrow({ where: { id: folder.id } }),
                auditTestingRepository.findEntries(folderEntityName, ids),
            ]);
            expect(count).toBe(0);
            expect(storedFolder.name).toBe(folder.name);
            const updateEntries = entries.filter(
                (entry) => entry.action === "UPDATE",
            );
            expect(updateEntries).toHaveLength(1);
            expect(
                findChange(updateEntries[0].changes, "name"),
            ).toBeUndefined();
        });

        it("writes no DELETE audit entry when a concurrent write makes a row stop matching the deleteMany filter", async () => {
            // Arrange
            const { rows, ids } = await createFolders(1);
            const [folder] = rows;

            // Act
            const { count } = await raceWithConcurrentPublish(folder.id, () =>
                prisma.folder.deleteMany({
                    where: { id: folder.id, isPublic: false },
                }),
            );

            // Assert
            const [storedFolder, deletedIds] = await Promise.all([
                prisma.folder.findUnique({ where: { id: folder.id } }),
                auditTestingRepository.findDeletedEntityIds(
                    folderEntityName,
                    ids,
                ),
            ]);
            expect(count).toBe(0);
            expect(storedFolder).not.toBeNull();
            expect(deletedIds).toEqual([]);
        });
    });

    describe("failure", () => {
        it("rejects a createMany row without an explicit id and writes nothing", async () => {
            // Arrange
            const { rows } = await arrangeFolderRows(1);
            const { id: _id, ...rowWithoutId } = rows[0];

            // Act
            const act = prisma.folder.createMany({
                data: [rowWithoutId as (typeof rows)[number]],
            });

            // Assert
            await expect(act).rejects.toThrow(
                "Cannot audit Folder.createMany rows without an explicit id.",
            );
            expect(
                await prisma.folder.findFirst({
                    where: { name: rowWithoutId.name },
                }),
            ).toBeNull();
        });
    });
});
