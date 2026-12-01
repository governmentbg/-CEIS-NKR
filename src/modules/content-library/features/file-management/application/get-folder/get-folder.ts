import "server-only";

import type { Folder } from "../../domain/folder";
import { folderRepository } from "../../infrastructure/folder-repository";

export function getFolder(folderId: string): Promise<Folder | null> {
    return folderRepository.findById(folderId);
}
