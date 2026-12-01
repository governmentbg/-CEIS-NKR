import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    PageForm,
    PublicContentItemType,
    publicContentAuthorizationService,
} from "@/modules/content-library";

export function generateMetadata() {
    return buildPageMetadata(str.contentLibrary.publicContent.title);
}

export default async function CreateReferencePublicContentItemPage() {
    await publicContentAuthorizationService.requirePublicContentManageAll();

    return (
        <PageForm mode="create" type={PublicContentItemType.ReferencePage} />
    );
}
