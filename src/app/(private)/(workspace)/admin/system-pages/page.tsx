import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { SystemPageList } from "@/modules/system-pages";

const manageSystemPagesPermission = {
    systemPages: [authorizationPermissions.systemPages.manageAll],
} as const;

export function generateMetadata() {
    return buildPageMetadata(str.systemPages.list.title);
}

export default async function AdminSystemPagesPage() {
    await authorizationService.requirePermissions({
        permissions: manageSystemPagesPermission,
    });

    return <SystemPageList />;
}
