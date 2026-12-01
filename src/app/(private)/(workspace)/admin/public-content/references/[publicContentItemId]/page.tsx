import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    PageForm,
    publicContentAuthorizationService,
} from "@/modules/content-library";

export function generateMetadata() {
    return buildPageMetadata(str.contentLibrary.publicContent.title);
}

export default async function EditReferencePublicContentItemPage({
    params,
}: Readonly<{
    params: Promise<{ publicContentItemId: string }>;
}>) {
    await publicContentAuthorizationService.requirePublicContentManageAll();

    const { publicContentItemId } = await params;

    return <PageForm mode="edit" publicContentItemId={publicContentItemId} />;
}
