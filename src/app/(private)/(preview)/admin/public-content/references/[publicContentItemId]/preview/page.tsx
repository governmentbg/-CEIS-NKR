import {
    buildEntityPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    getPublicContentItemNameById,
    PublicContentPageView,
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

export default async function PreviewReferencePublicContentItemPage({
    params,
}: Readonly<{
    params: Promise<{ publicContentItemId: string }>;
}>) {
    await publicContentAuthorizationService.requirePublicContentManageAll();

    const { publicContentItemId } = await params;

    return <PublicContentPageView publicContentItemId={publicContentItemId} />;
}
