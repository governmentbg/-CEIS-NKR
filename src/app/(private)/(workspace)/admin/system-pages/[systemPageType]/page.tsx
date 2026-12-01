import { notFound } from "next/navigation";

import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import {
    isValidSystemPageType,
    SystemPageForm,
    systemPageTypeKeywords,
} from "@/modules/system-pages";

const manageSystemPagesPermission = {
    systemPages: [authorizationPermissions.systemPages.manageAll],
} as const;

export async function generateMetadata({
    params,
}: Readonly<{
    params: Promise<{ systemPageType: string }>;
}>) {
    const { systemPageType } = await params;

    return buildPageMetadata(
        isValidSystemPageType(systemPageType)
            ? systemPageTypeKeywords[systemPageType]
            : str.systemPages.list.title,
    );
}

export default async function EditSystemPagePage({
    params,
}: Readonly<{
    params: Promise<{ systemPageType: string }>;
}>) {
    await authorizationService.requirePermissions({
        permissions: manageSystemPagesPermission,
    });

    const { systemPageType } = await params;

    if (!isValidSystemPageType(systemPageType)) {
        notFound();
    }

    return <SystemPageForm type={systemPageType} />;
}
