import "server-only";

import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";

export type PublicContentItemVisibility = {
    readonly isPublic: boolean;
};

export async function getPublicContentItemVisibilityByPageId(
    pageId: string,
): Promise<PublicContentItemVisibility | null> {
    return await publicContentReadOnlyRepository.getIsPublicByPageId(pageId);
}
