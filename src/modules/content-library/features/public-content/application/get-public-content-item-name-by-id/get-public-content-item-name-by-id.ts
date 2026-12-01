import "server-only";

import { cache } from "react";

import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";

// Titles a page from an item's own name. The visibility rule mirrors the views
// this titles (`PublicContentPageView`, `PublicContentInternalLinkView`): a
// non-public item is visible only to the admin preview. Without this the
// document title would leak the name of an item the reader cannot open.
export const getPublicContentItemNameById = cache(
    async function getPublicContentItemNameById(
        publicContentItemId: string,
        options?: { readonly isPublicView?: boolean },
    ): Promise<string | null> {
        const item =
            await publicContentReadOnlyRepository.getNameById(
                publicContentItemId,
            );

        if (!item || (options?.isPublicView && !item.isPublic)) {
            return null;
        }

        return item.name;
    },
);
