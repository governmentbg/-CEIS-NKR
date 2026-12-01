import "server-only";

import { forbidden, notFound } from "next/navigation";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { getFileEntry } from "./application/get-file-entry/get-file-entry";
import { getFolder } from "./application/get-folder/get-folder";
import type { FileEntry } from "./domain/file-entry";
import type { Folder } from "./domain/folder";

const manageFileAndFolder = {
    fileAndFolder: [authorizationPermissions.fileAndFolder.manage],
} as const;

const manageAllFileAndFolder = {
    fileAndFolder: [authorizationPermissions.fileAndFolder.manageAll],
} as const;

function toPermissionRequest(concedentOrganizationId: string | null) {
    return concedentOrganizationId === null
        ? { permissions: manageAllFileAndFolder }
        : {
              organizationId: concedentOrganizationId,
              permissions: manageFileAndFolder,
          };
}

async function hasManagePermission(
    concedentOrganizationId: string | null,
): Promise<boolean> {
    return authorizationService.hasPermissions(
        toPermissionRequest(concedentOrganizationId),
    );
}

async function canManageFolder(
    concedentOrganizationId: string | null,
    folder: Folder | null,
): Promise<void> {
    await authorizationService.requirePermissions(
        toPermissionRequest(concedentOrganizationId),
    );

    if (concedentOrganizationId === null || folder === null) {
        return;
    }

    const hasAccess = folder.accesses.some(
        (access) => access.organizationId === concedentOrganizationId,
    );

    if (!hasAccess) {
        forbidden();
    }
}

async function canManageFolderById(
    concedentOrganizationId: string | null,
    folderId: string,
): Promise<Folder> {
    const folder = await getFolder(folderId);

    if (!folder) {
        notFound();
    }

    await canManageFolder(concedentOrganizationId, folder);

    return folder;
}

async function canManageParentFolder(
    concedentOrganizationId: string | null,
    parentFolderId: string | null,
): Promise<Folder | null> {
    if (parentFolderId === null) {
        await canManageFolder(concedentOrganizationId, null);
        return null;
    }

    return canManageFolderById(concedentOrganizationId, parentFolderId);
}

async function canManageFileEntryById(
    concedentOrganizationId: string | null,
    fileEntryId: string,
): Promise<FileEntry> {
    const fileEntry = await getFileEntry(fileEntryId);

    if (!fileEntry) {
        notFound();
    }

    await canManageFolderById(
        concedentOrganizationId,
        fileEntry.parentFolderId,
    );

    return fileEntry;
}

export const folderAuthorizationService = {
    canManageFileEntryById,
    canManageFolder,
    canManageFolderById,
    canManageParentFolder,
    hasManagePermission,
};
