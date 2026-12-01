import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    InternalLinkForm,
    publicContentAuthorizationService,
} from "@/modules/content-library";

export function generateMetadata() {
    return buildPageMetadata(str.contentLibrary.publicContent.title);
}

export default async function EditInternalLinkPublicContentItemPage({
    params,
}: Readonly<{
    params: Promise<{ publicContentItemId: string }>;
}>) {
    await publicContentAuthorizationService.requirePublicContentManageAll();

    const { publicContentItemId } = await params;

    return (
        <InternalLinkForm
            mode="edit"
            publicContentItemId={publicContentItemId}
        />
    );
}
