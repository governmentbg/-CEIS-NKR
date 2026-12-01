import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { toSingleValueSearchParams } from "@/building-blocks/domain/pagination";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { FolderContent } from "@/modules/content-library";

const viewFileAndFolderPermission = {
    fileAndFolder: [authorizationPermissions.fileAndFolder.manageAll],
} as const;

export function generateMetadata() {
    return buildPageMetadata(str.contentLibrary.folderContent.root);
}

export default async function AdminFilesAndFoldersPage({
    searchParams,
}: Readonly<{
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
    await authorizationService.requirePermissions({
        permissions: viewFileAndFolderPermission,
    });

    const resolvedSearchParams = toSingleValueSearchParams(await searchParams);

    return (
        <FolderContent
            basePath="/admin/file-management"
            concedentOrganizationId={null}
            parentFolderId={resolvedSearchParams.folderId ?? null}
        />
    );
}
