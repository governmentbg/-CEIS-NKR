import {
    buildEntityPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    getPublicContentItemNameById,
    PublicContentPageView,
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

export default async function InformationReferencePage({
    params,
}: Readonly<{
    params: Promise<{ publicContentItemId: string }>;
}>) {
    const { publicContentItemId } = await params;

    return (
        <PublicContentPageView
            publicContentItemId={publicContentItemId}
            isPublicView
        />
    );
}
