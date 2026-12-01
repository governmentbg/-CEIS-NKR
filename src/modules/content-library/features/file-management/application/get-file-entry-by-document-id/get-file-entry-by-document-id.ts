import "server-only";

import type { FileEntry } from "../../domain/file-entry";
import { fileEntryRepository } from "../../infrastructure/file-entry-repository";

export function getFileEntryByDocumentId(
    documentId: string,
): Promise<FileEntry | null> {
    return fileEntryRepository.findByDocumentId(documentId);
}
