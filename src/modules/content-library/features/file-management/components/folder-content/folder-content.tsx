import { IconFolderOpen } from "@tabler/icons-react";
import Link from "next/link";
import { type Keyword, str } from "@/building-blocks/application/localization";
import { FileTypeIcon } from "@/components/common/file-type-icon";
import { NkrMessage } from "@/components/common/nkr-message";
import {
    NkrTable,
    NkrTableCell,
    NkrTableEmpty,
    NkrTableRow,
} from "@/components/common/nkr-table";
import { tw } from "@/components/lib/utils";
import type { NkrBreadcrumbItem } from "@/components/page/nkr-breadcrumb";
import PrivatePageLayout from "@/components/page/private-page-layout";
import { getConcedentOrganizationsForPicker } from "@/modules/core/contract";
import { VisibilityBadge } from "../../../../components";
import { getFolderContent } from "../../application/get-folder-content/get-folder-content";
import { FolderType } from "../../domain/folder-type";
import { folderAuthorizationService } from "../../folder-authorization-service";
import { CreateFolderDialog } from "./create-folder-dialog";
import { FileActionsMenu } from "./file-actions-menu";
import { FileNameDownloadButton } from "./file-name-download-button";
import { FolderActionsMenu } from "./folder-actions-menu";
import { UploadFileControl } from "./upload-file-control";

export async function FolderContent({
    basePath,
    concedentOrganizationId,
    parentFolderId,
}: {
    readonly basePath: string;
    readonly concedentOrganizationId: string | null;
    readonly parentFolderId: string | null;
}) {
    const [result, canManage, organizationOptions] = await Promise.all([
        getFolderContent({ concedentOrganizationId, parentFolderId }),
        folderAuthorizationService.hasManagePermission(concedentOrganizationId),
        concedentOrganizationId === null
            ? getConcedentOrganizationsForPicker()
            : Promise.resolve([]),
    ]);

    if (!result.isSuccess) {
        return (
            <PrivatePageLayout
                titleKeyword={str.contentLibrary.folderContent.root}
            >
                <NkrMessage
                    variant="error"
                    description={result.error.messageKeyword as Keyword}
                />
            </PrivatePageLayout>
        );
    }

    const {
        currentFolder,
        path,
        folders,
        files,
        accessOrganizationIdsByFolderId,
    } = result.value;
    const isSystemAdmin = canManage && concedentOrganizationId === null;
    const canCreateFolder =
        concedentOrganizationId === null || parentFolderId !== null;
    const breadcrumbs: NkrBreadcrumbItem[] = currentFolder
        ? [
              {
                  href: basePath,
                  label: str.contentLibrary.folderContent.root,
              },
              ...path.map((folder) => ({
                  href: folderHref(basePath, folder.id),
                  text: folder.name,
              })),
              {
                  href: folderHref(basePath, currentFolder.id),
                  text: currentFolder.name,
              },
          ]
        : [];

    return (
        <PrivatePageLayout
            titleKeyword={str.contentLibrary.folderContent.root}
            title={result.value.currentFolder?.name}
            breadcrumbs={breadcrumbs}
        >
            <section className="grid gap-4">
                {canManage && canCreateFolder && (
                    <div className="flex flex-wrap justify-end gap-2 items-center">
                        {parentFolderId !== null && (
                            <UploadFileControl
                                concedentOrganizationId={
                                    concedentOrganizationId
                                }
                                parentFolderId={parentFolderId}
                            />
                        )}
                        <CreateFolderDialog
                            concedentOrganizationId={concedentOrganizationId}
                            parentFolderId={parentFolderId}
                        />
                    </div>
                )}
                <NkrTable
                    headers={[
                        {
                            key: "name",
                            keyword: str.contentLibrary.folderContent.name,
                            width: 60,
                        },
                        {
                            key: "visibility",
                            keyword:
                                str.contentLibrary.folderContent.visibility,
                            width: 30,
                        },
                        {
                            key: "actions",
                            widthClassName: tw`w-12`,
                            align: "right" as const,
                        },
                    ]}
                >
                    {folders.length || files.length ? (
                        <>
                            {folders.map((folder) => (
                                <NkrTableRow key={folder.id}>
                                    <NkrTableCell>
                                        <Link
                                            className="flex items-center gap-2 font-semibold text-blue-900 hover:underline"
                                            href={folderHref(
                                                basePath,
                                                folder.id,
                                            )}
                                        >
                                            <IconFolderOpen className="size-4 shrink-0 text-amber-500" />
                                            {folder.name}
                                        </Link>
                                    </NkrTableCell>
                                    <NkrTableCell>
                                        <VisibilityBadge
                                            isFolder={true}
                                            isPublic={folder.isPublic}
                                        />
                                    </NkrTableCell>
                                    <NkrTableCell className="text-right">
                                        {canManage && (
                                            <FolderActionsMenu
                                                canManage={canManage}
                                                canManageAccess={isSystemAdmin}
                                                concedentOrganizationId={
                                                    concedentOrganizationId
                                                }
                                                currentAccessOrganizationIds={
                                                    accessOrganizationIdsByFolderId[
                                                        folder.id
                                                    ] ?? []
                                                }
                                                folderId={folder.id}
                                                folderName={folder.name}
                                                isPublic={folder.isPublic}
                                                isReferencedByPublicContent={
                                                    folder.isReferencedByPublicContent
                                                }
                                                isSystemFolder={
                                                    folder.type ===
                                                    FolderType.system
                                                }
                                                organizationOptions={
                                                    organizationOptions
                                                }
                                                parentAccessOrganizationIds={
                                                    currentFolder?.accessOrganizationIds ??
                                                    []
                                                }
                                            />
                                        )}
                                    </NkrTableCell>
                                </NkrTableRow>
                            ))}
                            {files.map((file) => (
                                <NkrTableRow key={file.id}>
                                    <NkrTableCell>
                                        {canManage ? (
                                            <FileNameDownloadButton
                                                concedentOrganizationId={
                                                    concedentOrganizationId
                                                }
                                                fileEntryId={file.id}
                                                fileName={file.name}
                                            />
                                        ) : (
                                            <span className="flex items-center gap-2">
                                                <FileTypeIcon
                                                    fileName={file.name}
                                                />
                                                {file.name}
                                            </span>
                                        )}
                                    </NkrTableCell>
                                    <NkrTableCell>
                                        <VisibilityBadge
                                            isFolder={false}
                                            isPublic={file.isPublic}
                                        />
                                    </NkrTableCell>
                                    <NkrTableCell className="text-right">
                                        {canManage && (
                                            <FileActionsMenu
                                                canManage={canManage}
                                                concedentOrganizationId={
                                                    concedentOrganizationId
                                                }
                                                fileEntryId={file.id}
                                                fileName={file.name}
                                                isParentFolderPublic={
                                                    currentFolder?.isPublic ??
                                                    false
                                                }
                                                isPublic={file.isPublic}
                                                isReferencedByPublicContent={
                                                    file.isReferencedByPublicContent
                                                }
                                            />
                                        )}
                                    </NkrTableCell>
                                </NkrTableRow>
                            ))}
                        </>
                    ) : (
                        <NkrTableEmpty
                            colSpan={3}
                            keyword={str.contentLibrary.folderContent.empty}
                        />
                    )}
                </NkrTable>
            </section>
        </PrivatePageLayout>
    );
}

function folderHref(basePath: string, folderId: string): string {
    return `${basePath}?folderId=${folderId}`;
}
