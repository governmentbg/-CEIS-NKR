import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { PublicContentList } from "@/modules/content-library";

const viewPublicContentPermission = {
    publicContent: [authorizationPermissions.publicContent.manageAll],
} as const;

export function generateMetadata() {
    return buildPageMetadata(str.contentLibrary.publicContent.title);
}

export default async function AdminPublicContentPage() {
    await authorizationService.requirePermissions({
        permissions: viewPublicContentPermission,
    });

    return <PublicContentList />;
}
