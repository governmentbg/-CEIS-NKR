import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    ExternalLinkForm,
    publicContentAuthorizationService,
} from "@/modules/content-library";

export function generateMetadata() {
    return buildPageMetadata(str.contentLibrary.publicContent.title);
}

export default async function EditExternalLinkPublicContentItemPage({
    params,
}: Readonly<{
    params: Promise<{ publicContentItemId: string }>;
}>) {
    await publicContentAuthorizationService.requirePublicContentManageAll();

    const { publicContentItemId } = await params;

    return (
        <ExternalLinkForm
            mode="edit"
            publicContentItemId={publicContentItemId}
        />
    );
}
