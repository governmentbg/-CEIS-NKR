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

export default async function CreateInternalLinkPublicContentItemPage() {
    await publicContentAuthorizationService.requirePublicContentManageAll();

    return <InternalLinkForm mode="create" />;
}
