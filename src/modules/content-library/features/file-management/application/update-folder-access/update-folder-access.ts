import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { ConcedentRootFolderEntry } from "../../domain/concedent-root-folder-entry";
import { ConcedentRootFolders } from "../../domain/concedent-root-folders";
import type { Folder } from "../../domain/folder";
import { concedentRootFoldersRepository } from "../../infrastructure/concedent-root-folders-repository";
import { fileManagementReadOnlyRepository } from "../../infrastructure/file-management-read-only-repository";
import { folderRepository } from "../../infrastructure/folder-repository";

export type UpdateFolderAccessUseCaseInput = {
    readonly folder: Folder;
    readonly organizationIds: readonly string[];
    readonly accessGivenBy: string | null;
};

export async function updateFolderAccess({
    folder,
    organizationIds,
    accessGivenBy,
}: UpdateFolderAccessUseCaseInput): Promise<Result> {
    const currentOrganizationIds = folder.accesses.map(
        (access) => access.organizationId,
    );
    const toGrant = organizationIds.filter(
        (id) => !currentOrganizationIds.includes(id),
    );
    const toRevoke = currentOrganizationIds.filter(
        (id) => !organizationIds.includes(id),
    );

    if (toGrant.length === 0 && toRevoke.length === 0) {
        return success();
    }

    // Organizations that already reach this folder by drilling down from its
    // parent. A folder whose parent isn't in this set is this folder's own
    // entry point into that organization's portal (see
    // buildRootFolderEntryWrites) for every other organization.
    const parentFolderAccessOrganizationIds =
        folder.parentFolderId !== null
            ? await getOrganizationIdsWithAccess(folder.parentFolderId)
            : new Set<string>();

    if (toRevoke.length > 0) {
        const blockedOrganizationId = toRevoke.find((id) =>
            parentFolderAccessOrganizationIds.has(id),
        );
        if (blockedOrganizationId) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    str.contentLibrary.errors.folderAccessGrantedByParent,
            });
        }
    }

    for (const organizationId of toGrant) {
        const grantResult = folder.grantAccess(organizationId, accessGivenBy);
        if (!grantResult.isSuccess) {
            return grantResult;
        }
    }
    for (const organizationId of toRevoke) {
        const revokeResult = folder.revokeAccess(organizationId);
        if (!revokeResult.isSuccess) {
            return revokeResult;
        }
    }

    const organizationIdsNeedingRootEntry = toGrant.filter(
        (organizationId) =>
            !parentFolderAccessOrganizationIds.has(organizationId),
    );
    let rootFolderEntryWrites: RootFolderEntryWrite[] = [];
    if (organizationIdsNeedingRootEntry.length > 0) {
        const writesResult = await buildRootFolderEntryWrites(
            folder.id,
            organizationIdsNeedingRootEntry,
        );
        if (!writesResult.isSuccess) {
            return writesResult;
        }
        rootFolderEntryWrites = writesResult.value;
    }

    const rootFolderEntryRemovals =
        toRevoke.length > 0
            ? await buildRootFolderEntryRemovals(folder.id, toRevoke)
            : [];

    const descendantFolderIds = await collectDescendantFolderIds(folder.id);
    const affectedFolderIds = [folder.id, ...descendantFolderIds];

    // An organization newly granted access to this folder can now reach every
    // descendant by drilling down from it (or from whatever already gave it
    // access above). Any root folder entry it previously held on one of those
    // descendants — registered back when that descendant was its only way in
    // — is now a stale duplicate entry point and must be removed.
    const staleDescendantRootFolderEntryRemovals =
        toGrant.length > 0 && descendantFolderIds.length > 0
            ? await buildDescendantRootFolderEntryRemovals(
                  descendantFolderIds,
                  toGrant,
              )
            : [];

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.fileAndFolder,
        operationType: applicationLogOperationType.updateFolderAccess,
    });

    await executeInTransaction(async () => {
        for (const organizationId of toGrant) {
            await folderRepository.grantAccessForFolderIds(
                affectedFolderIds,
                organizationId,
                accessGivenBy,
            );
        }
        for (const organizationId of toRevoke) {
            await folderRepository.revokeAccessForFolderIds(
                affectedFolderIds,
                organizationId,
            );
        }
        for (const write of rootFolderEntryWrites) {
            if (write.kind === "create") {
                await concedentRootFoldersRepository.create(
                    write.concedentRootFolders,
                );
            } else {
                await concedentRootFoldersRepository.addFolderEntry(
                    write.entry,
                );
            }
        }
        for (const removal of [
            ...rootFolderEntryRemovals,
            ...staleDescendantRootFolderEntryRemovals,
        ]) {
            await concedentRootFoldersRepository.removeFolderEntry(
                removal.concedentRootFoldersId,
                removal.folderId,
            );
        }

        await writeLog({
            folderId: folder.id,
            grantedOrganizationIds: toGrant,
            revokedOrganizationIds: toRevoke,
        });
    });

    return success();
}

async function getOrganizationIdsWithAccess(
    folderId: string,
): Promise<Set<string>> {
    const accesses =
        await fileManagementReadOnlyRepository.findAccessesByFolderIds([
            folderId,
        ]);
    return new Set(accesses.map((access) => access.organizationId));
}

type RootFolderEntryWrite =
    | {
          readonly kind: "create";
          readonly concedentRootFolders: ConcedentRootFolders;
      }
    | { readonly kind: "addEntry"; readonly entry: ConcedentRootFolderEntry };

// A folder only shows up at the top of an organization's own portal
// (parentFolderId === null in getFolderContent) if it's registered as one of
// that organization's root folder entries. That isn't only true root folders:
// it also covers a folder whose parent the organization can't see (see
// createFolder, which registers a root entry the same way on folder
// creation) — in both cases the folder is the organization's own entry point,
// since nothing above it is reachable by drilling down.
async function buildRootFolderEntryWrites(
    folderId: string,
    organizationIds: readonly string[],
): Promise<Result<RootFolderEntryWrite[]>> {
    const writes: RootFolderEntryWrite[] = [];

    for (const organizationId of organizationIds) {
        const concedentRootFolders =
            await concedentRootFoldersRepository.findByConcedentOrganizationId(
                organizationId,
            );

        if (!concedentRootFolders) {
            const createResult = ConcedentRootFolders.create({
                concedentOrganizationId: organizationId,
                folderIds: [folderId],
            });
            if (!createResult.isSuccess) {
                return createResult;
            }
            writes.push({
                kind: "create",
                concedentRootFolders: createResult.value,
            });
            continue;
        }

        const alreadyRoot = concedentRootFolders.entries.some(
            (entry) => entry.folderId === folderId,
        );
        if (alreadyRoot) {
            continue;
        }

        const addResult = concedentRootFolders.addFolder(folderId);
        if (!addResult.isSuccess) {
            return addResult;
        }
        writes.push({ kind: "addEntry", entry: addResult.value });
    }

    return success(writes);
}

type RootFolderEntryRemoval = {
    readonly concedentRootFoldersId: string;
    readonly folderId: string;
};

// The counterpart to buildRootFolderEntryWrites: once an organization no
// longer has access to a folder, any root folder entry pointing to it (root
// entries can exist on any folder, not just true root folders — see above)
// is stale and removed, when one exists.
async function buildRootFolderEntryRemovals(
    folderId: string,
    organizationIds: readonly string[],
): Promise<RootFolderEntryRemoval[]> {
    const removals: RootFolderEntryRemoval[] = [];

    for (const organizationId of organizationIds) {
        const concedentRootFolders =
            await concedentRootFoldersRepository.findByConcedentOrganizationId(
                organizationId,
            );
        if (!concedentRootFolders) {
            continue;
        }

        const removeResult = concedentRootFolders.removeFolder(folderId);
        if (removeResult.isSuccess) {
            removals.push({
                concedentRootFoldersId: concedentRootFolders.id,
                folderId,
            });
        }
    }

    return removals;
}

// A newly granted organization may already hold root folder entries on
// folders inside this subtree, registered before it could reach them any
// other way. Now that it can drill down to them from this folder (or
// higher), those entries no longer mark a distinct entry point and are
// removed.
async function buildDescendantRootFolderEntryRemovals(
    descendantFolderIds: readonly string[],
    organizationIds: readonly string[],
): Promise<RootFolderEntryRemoval[]> {
    const removals: RootFolderEntryRemoval[] = [];

    for (const organizationId of organizationIds) {
        const concedentRootFolders =
            await concedentRootFoldersRepository.findByConcedentOrganizationId(
                organizationId,
            );
        if (!concedentRootFolders) {
            continue;
        }

        const staleEntries = concedentRootFolders.entries.filter((entry) =>
            descendantFolderIds.includes(entry.folderId),
        );
        for (const entry of staleEntries) {
            removals.push({
                concedentRootFoldersId: concedentRootFolders.id,
                folderId: entry.folderId,
            });
        }
    }

    return removals;
}

async function collectDescendantFolderIds(
    rootFolderId: string,
): Promise<string[]> {
    const folderIds: string[] = [];
    let currentLevelIds = [rootFolderId];

    while (currentLevelIds.length > 0) {
        const childFolders =
            await fileManagementReadOnlyRepository.findFoldersByParentIds(
                currentLevelIds,
            );

        currentLevelIds = childFolders.map((childFolder) => childFolder.id);
        folderIds.push(...currentLevelIds);
    }

    return folderIds;
}
