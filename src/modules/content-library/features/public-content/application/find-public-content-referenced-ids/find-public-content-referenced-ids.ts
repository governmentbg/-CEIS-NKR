import "server-only";

import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";

export type PublicContentReferencedIds = {
    readonly folderIds: readonly string[];
    readonly fileEntryIds: readonly string[];
};

export async function findPublicContentReferencedIds(input: {
    readonly folderIds: readonly string[];
    readonly fileEntryIds: readonly string[];
}): Promise<PublicContentReferencedIds> {
    if (input.folderIds.length === 0 && input.fileEntryIds.length === 0) {
        return { folderIds: [], fileEntryIds: [] };
    }

    return publicContentReadOnlyRepository.findReferencedFolderAndFileEntryIds(
        input,
    );
}
