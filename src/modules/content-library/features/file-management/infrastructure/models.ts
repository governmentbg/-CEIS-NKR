import type { FolderType } from "../domain/folder-type";

export interface FolderListItem {
    readonly id: string;
    readonly name: string;
    readonly type: FolderType;
    readonly isPublic: boolean;
    readonly parentFolderId: string | null;
}

export interface FileEntryListItem {
    readonly id: string;
    readonly documentId: string;
    readonly name: string;
    readonly isPublic: boolean;
    readonly parentFolderId: string;
}
