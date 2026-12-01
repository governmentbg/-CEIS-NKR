import "server-only";

import type { FileEntry } from "../../domain/file-entry";
import { fileEntryRepository } from "../../infrastructure/file-entry-repository";

export function getFileEntry(fileEntryId: string): Promise<FileEntry | null> {
    return fileEntryRepository.findById(fileEntryId);
}
