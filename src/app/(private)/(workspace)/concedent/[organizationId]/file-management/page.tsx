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

const manageFileAndFolderPermission = {
    fileAndFolder: [authorizationPermissions.fileAndFolder.manage],
} as const;

export function generateMetadata() {
    return buildPageMetadata(str.contentLibrary.folderContent.root);
}

export default async function ConcedentFilesAndFoldersPage({
    params,
    searchParams,
}: Readonly<{
    params: Promise<{ organizationId: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
    const [{ organizationId }, resolvedSearchParams] = await Promise.all([
        params,
        searchParams,
    ]);

    await authorizationService.requirePermissions({
        organizationId,
        permissions: manageFileAndFolderPermission,
    });

    const singleValueSearchParams =
        toSingleValueSearchParams(resolvedSearchParams);

    return (
        <FolderContent
            basePath={`/concedent/${organizationId}/file-management`}
            concedentOrganizationId={organizationId}
            parentFolderId={singleValueSearchParams.folderId ?? null}
        />
    );
}
