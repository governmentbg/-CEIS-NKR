import {
    buildEntityPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { toSingleValueSearchParams } from "@/building-blocks/domain/pagination";
import {
    getPublicContentItemNameById,
    PublicContentInternalLinkView,
    publicContentAuthorizationService,
} from "@/modules/content-library";

export async function generateMetadata({
    params,
}: Readonly<{
    params: Promise<{ publicContentItemId: string }>;
}>) {
    // The page authorizes too, but Next runs generateMetadata independently:
    // without this an unauthorized request gets a non-public name in the title.
    await publicContentAuthorizationService.requirePublicContentManageAll();

    const { publicContentItemId } = await params;

    return buildEntityPageMetadata(
        await getPublicContentItemNameById(publicContentItemId),
        str.core.nav.information,
    );
}

export default async function PreviewInternalLinkPublicContentItemPage({
    params,
    searchParams,
}: Readonly<{
    params: Promise<{ publicContentItemId: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
    await publicContentAuthorizationService.requirePublicContentManageAll();

    const [{ publicContentItemId }, resolvedSearchParams] = await Promise.all([
        params,
        searchParams,
    ]);
    const { folderId } = toSingleValueSearchParams(resolvedSearchParams);

    return (
        <PublicContentInternalLinkView
            publicContentItemId={publicContentItemId}
            folderId={folderId ?? null}
            basePath={`/admin/public-content/internal-links/${publicContentItemId}/preview`}
        />
    );
}
