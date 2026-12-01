import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
// Imported by file path rather than the public-content barrel: that feature
// already imports file-management's index, so routing this through
// public-content's index would make the feature dependency graph cyclic.
import { findPublicContentReferencedIds } from "../../../public-content/application/find-public-content-referenced-ids/find-public-content-referenced-ids";
import type { Folder } from "../../domain/folder";
import { FolderType } from "../../domain/folder-type";
import { concedentRootFoldersRepository } from "../../infrastructure/concedent-root-folders-repository";
import { fileManagementReadOnlyRepository } from "../../infrastructure/file-management-read-only-repository";
import { folderRepository } from "../../infrastructure/folder-repository";
import type {
    FileEntryListItem,
    FolderListItem,
} from "../../infrastructure/models";

export type FolderListItemWithPublicContentReference = FolderListItem & {
    readonly isReferencedByPublicContent: boolean;
};

export type FileEntryListItemWithPublicContentReference = FileEntryListItem & {
    readonly isReferencedByPublicContent: boolean;
};

export type GetFolderContentResult = {
    readonly currentFolder: {
        readonly id: string;
        readonly name: string;
        readonly isPublic: boolean;
        readonly accessOrganizationIds: string[];
    } | null;
    readonly path: readonly { readonly id: string; readonly name: string }[];
    readonly folders: readonly FolderListItemWithPublicContentReference[];
    readonly files: readonly FileEntryListItemWithPublicContentReference[];
    readonly accessOrganizationIdsByFolderId: Readonly<
        Record<string, readonly string[]>
    >;
};

type GetFolderContentInput = {
    readonly concedentOrganizationId: string | null;
    readonly parentFolderId: string | null;
};

export async function getFolderContent(
    input: GetFolderContentInput,
): Promise<Result<GetFolderContentResult>> {
    const { concedentOrganizationId, parentFolderId } = input;

    if (parentFolderId === null) {
        const folders =
            concedentOrganizationId === null
                ? await fileManagementReadOnlyRepository.findFoldersByParentId(
                      null,
                  )
                : await findConcedentRootFolders(concedentOrganizationId);
        const [accessOrganizationIdsByFolderId, foldersWithReference] =
            await Promise.all([
                buildAccessOrganizationIdsByFolderId(
                    folders,
                    concedentOrganizationId,
                ),
                attachPublicContentReferenceFlag(folders, []),
            ]);

        return success({
            currentFolder: null,
            path: [],
            folders: foldersWithReference.folders,
            files: [],
            accessOrganizationIdsByFolderId,
        });
    }

    const currentFolder = await folderRepository.findById(parentFolderId);
    if (!currentFolder) {
        return folderNotFoundFailure();
    }

    const ancestorChain = await loadAncestorChain(currentFolder);

    let visibleChain = ancestorChain;
    if (concedentOrganizationId) {
        const accessBoundaryIndex = ancestorChain.findIndex(
            (folder) => !hasFolderAccess(folder, concedentOrganizationId),
        );
        if (accessBoundaryIndex === 0) {
            return folderAccessDeniedFailure();
        }
        visibleChain =
            accessBoundaryIndex === -1
                ? ancestorChain
                : ancestorChain.slice(0, accessBoundaryIndex);
    }

    const [folders, files] = await Promise.all([
        fileManagementReadOnlyRepository.findFoldersByParentId(parentFolderId),
        fileManagementReadOnlyRepository.findFileEntriesByFolderId(
            parentFolderId,
        ),
    ]);
    const [accessOrganizationIdsByFolderId, contentWithReference] =
        await Promise.all([
            buildAccessOrganizationIdsByFolderId(
                folders,
                concedentOrganizationId,
            ),
            attachPublicContentReferenceFlag(folders, files),
        ]);
    const accessOrganizationIds =
        concedentOrganizationId === null
            ? currentFolder.accesses.map((access) => access.organizationId)
            : [];

    return success({
        currentFolder: {
            id: currentFolder.id,
            name: currentFolder.name,
            isPublic: currentFolder.isPublic,
            accessOrganizationIds,
        },
        path: visibleChain
            .slice(1)
            .reverse()
            .map((folder) => ({ id: folder.id, name: folder.name })),
        folders: contentWithReference.folders,
        files: contentWithReference.files,
        accessOrganizationIdsByFolderId,
    });
}

// Direct existence check only (no subtree walk): cheap enough to run eagerly
// for every listing so the delete button can render already-disabled. A
// folder blocked only by a reference nested somewhere inside it is checked
// separately, on click, since that requires walking the whole subtree.
async function attachPublicContentReferenceFlag(
    folders: readonly FolderListItem[],
    files: readonly FileEntryListItem[],
): Promise<{
    folders: FolderListItemWithPublicContentReference[];
    files: FileEntryListItemWithPublicContentReference[];
}> {
    const referenced = await findPublicContentReferencedIds({
        folderIds: folders.map((folder) => folder.id),
        fileEntryIds: files.map((file) => file.id),
    });
    const referencedFolderIds = new Set(referenced.folderIds);
    const referencedFileEntryIds = new Set(referenced.fileEntryIds);

    return {
        folders: folders.map((folder) => ({
            ...folder,
            isReferencedByPublicContent: referencedFolderIds.has(folder.id),
        })),
        files: files.map((file) => ({
            ...file,
            isReferencedByPublicContent: referencedFileEntryIds.has(file.id),
        })),
    };
}

// Only the system-admin view (concedentOrganizationId === null) ever renders
// the manage-access UI, so the extra query is skipped entirely otherwise.
async function buildAccessOrganizationIdsByFolderId(
    folders: readonly FolderListItem[],
    concedentOrganizationId: string | null,
): Promise<Record<string, readonly string[]>> {
    if (concedentOrganizationId !== null) {
        return {};
    }

    const dynamicFolderIds = folders
        .filter((folder) => folder.type === FolderType.dynamic)
        .map((folder) => folder.id);
    const accesses =
        await fileManagementReadOnlyRepository.findAccessesByFolderIds(
            dynamicFolderIds,
        );

    const accessOrganizationIdsByFolderId: Record<string, string[]> = {};
    for (const access of accesses) {
        const existing = accessOrganizationIdsByFolderId[access.folderId];
        if (existing) {
            existing.push(access.organizationId);
        } else {
            accessOrganizationIdsByFolderId[access.folderId] = [
                access.organizationId,
            ];
        }
    }
    return accessOrganizationIdsByFolderId;
}

async function findConcedentRootFolders(
    concedentOrganizationId: string,
): Promise<FolderListItem[]> {
    const folderIds = await findConcedentRootFolderIds(concedentOrganizationId);
    const accessibleFolderIds =
        await fileManagementReadOnlyRepository.findFolderIdsWithAccess(
            folderIds,
            concedentOrganizationId,
        );
    return fileManagementReadOnlyRepository.findFoldersByIds(
        accessibleFolderIds,
    );
}

async function findConcedentRootFolderIds(
    concedentOrganizationId: string,
): Promise<string[]> {
    const concedentRootFolders =
        await concedentRootFoldersRepository.findByConcedentOrganizationId(
            concedentOrganizationId,
        );
    return concedentRootFolders?.entries.map((entry) => entry.folderId) ?? [];
}

async function loadAncestorChain(folder: Folder): Promise<Folder[]> {
    const chain: Folder[] = [folder];

    let current = folder;
    while (current.parentFolderId !== null) {
        const parent = await folderRepository.findById(current.parentFolderId);
        if (!parent) {
            break;
        }

        chain.push(parent);
        current = parent;
    }

    return chain;
}

function hasFolderAccess(folder: Folder, organizationId: string): boolean {
    return folder.accesses.some(
        (access) => access.organizationId === organizationId,
    );
}

function folderNotFoundFailure(): Result<GetFolderContentResult> {
    return failure({
        kind: failureKind.notFound,
        messageKeyword: str.contentLibrary.errors.folderNotFound,
    });
}

function folderAccessDeniedFailure(): Result<GetFolderContentResult> {
    return failure({
        kind: failureKind.state,
        messageKeyword: str.contentLibrary.errors.folderAccessDenied,
    });
}
