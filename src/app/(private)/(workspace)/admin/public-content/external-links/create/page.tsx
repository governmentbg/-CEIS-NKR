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

export default async function CreateExternalLinkPublicContentItemPage() {
    await publicContentAuthorizationService.requirePublicContentManageAll();

    return <ExternalLinkForm mode="create" />;
}
