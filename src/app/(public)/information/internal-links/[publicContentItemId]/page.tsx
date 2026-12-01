import {
    buildEntityPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { toSingleValueSearchParams } from "@/building-blocks/domain/pagination";
import {
    getPublicContentItemNameById,
    PublicContentInternalLinkView,
} from "@/modules/content-library";

export async function generateMetadata({
    params,
}: Readonly<{
    params: Promise<{ publicContentItemId: string }>;
}>) {
    const { publicContentItemId } = await params;

    return buildEntityPageMetadata(
        await getPublicContentItemNameById(publicContentItemId, {
            isPublicView: true,
        }),
        str.core.nav.information,
    );
}

export default async function InformationInternalLinkPage({
    params,
    searchParams,
}: Readonly<{
    params: Promise<{ publicContentItemId: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
    const [{ publicContentItemId }, resolvedSearchParams] = await Promise.all([
        params,
        searchParams,
    ]);
    const { folderId } = toSingleValueSearchParams(resolvedSearchParams);

    return (
        <PublicContentInternalLinkView
            publicContentItemId={publicContentItemId}
            folderId={folderId ?? null}
            basePath={`/information/internal-links/${publicContentItemId}`}
            isPublicView
        />
    );
}
