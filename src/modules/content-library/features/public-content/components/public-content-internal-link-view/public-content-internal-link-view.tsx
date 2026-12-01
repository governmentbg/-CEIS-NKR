import { IconFolderOpen } from "@tabler/icons-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslator, str } from "@/building-blocks/application/localization";
import { NkrMessage } from "@/components/common/nkr-message";
import type { NkrBreadcrumbItem } from "@/components/page/nkr-breadcrumb";
import PublicPageLayout from "@/components/page/public-page-layout";
import { getFileEntry } from "../../../file-management";
import { getPublicContentFolderPreview } from "../../application/get-public-content-folder-preview/get-public-content-folder-preview";
import { PublicContentItemType } from "../../domain/public-content-item-type";
import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";
import { informationBreadcrumbs } from "../information-breadcrumb";
import { DocumentLink } from "./document-link";
import { FolderDownloadButton } from "./folder-download-button";

export async function PublicContentInternalLinkView({
    publicContentItemId,
    folderId,
    basePath,
    isPublicView,
}: {
    readonly publicContentItemId: string;
    readonly folderId: string | null;
    readonly basePath: string;
    readonly isPublicView?: boolean;
}) {
    const item =
        await publicContentReadOnlyRepository.findById(publicContentItemId);

    if (!item || (isPublicView && !item.isPublic)) {
        notFound();
    }

    if (item.type === PublicContentItemType.InternalFileLink) {
        const fileEntry = item.fileEntryId
            ? await getFileEntry(item.fileEntryId)
            : null;
        if (!fileEntry) {
            notFound();
        }

        return (
            <PublicPageLayout
                title={item.name}
                breadcrumbs={
                    isPublicView
                        ? [...informationBreadcrumbs, { text: item.name }]
                        : undefined
                }
            >
                <div className="grid gap-6">
                    {!item.isPublic && (
                        <NkrMessage
                            variant="info"
                            description={
                                str.contentLibrary.publicContent
                                    .previewNotPublicWarning
                            }
                        />
                    )}
                    {fileEntry.isPublic ? (
                        <ul className="grid gap-2">
                            <li>
                                <DocumentLink
                                    documentId={fileEntry.documentId}
                                    folderId={null}
                                    name={fileEntry.name}
                                    publicContentItemId={publicContentItemId}
                                />
                            </li>
                        </ul>
                    ) : (
                        <NkrMessage
                            variant="warning"
                            description={
                                str.contentLibrary.publicContent
                                    .previewTargetNotPublicWarning
                            }
                        />
                    )}
                </div>
            </PublicPageLayout>
        );
    }

    if (item.type !== PublicContentItemType.InternalFolderLink) {
        notFound();
    }

    const [t, preview] = await Promise.all([
        getTranslator(),
        getPublicContentFolderPreview({ publicContentItemId, folderId }),
    ]);

    if (!preview) {
        notFound();
    }

    const notPublicWarning = (
        <NkrMessage
            variant="warning"
            description={
                str.contentLibrary.publicContent.previewTargetNotPublicWarning
            }
        />
    );

    const breadcrumbs: NkrBreadcrumbItem[] = [
        ...(isPublicView ? [...informationBreadcrumbs] : []),
        { href: basePath, text: item.name },
        ...preview.path.map((folder) => ({
            href: `${basePath}?folderId=${folder.id}`,
            text: folder.name,
        })),
        ...(preview.currentFolder
            ? [{ text: preview.currentFolder?.name }]
            : []),
    ];

    const title = preview.currentFolder?.name ?? item.name;

    const folderContent =
        preview.folders.length === 0 && preview.files.length === 0 ? (
            <div className="text-slate-500">
                {t(str.contentLibrary.folderContent.empty)}
            </div>
        ) : (
            <ul className="grid gap-2">
                {preview.folders.map((folder) => (
                    <li
                        key={folder.id}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-blacks-50"
                    >
                        <FolderLink
                            href={`${basePath}?folderId=${folder.id}`}
                            name={folder.name}
                        />
                        <FolderDownloadButton
                            folderId={folder.id}
                            publicContentItemId={publicContentItemId}
                        />
                    </li>
                ))}
                {preview.files.map((file) => (
                    <li key={file.id}>
                        <DocumentLink
                            documentId={file.documentId}
                            folderId={folderId}
                            name={file.name}
                            publicContentItemId={publicContentItemId}
                        />
                    </li>
                ))}
            </ul>
        );

    return (
        <PublicPageLayout title={title} breadcrumbs={breadcrumbs}>
            <div className="grid gap-6">
                {!item.isPublic && (
                    <NkrMessage
                        variant="info"
                        description={
                            str.contentLibrary.publicContent
                                .previewNotPublicWarning
                        }
                    />
                )}
                {preview.rootFolderIsPublic ? folderContent : notPublicWarning}
            </div>
        </PublicPageLayout>
    );
}

function FolderLink({
    href,
    name,
}: {
    readonly href: string;
    readonly name: string;
}) {
    return (
        <Link
            className="flex flex-1 items-center gap-2 font-semibold"
            href={href}
        >
            <IconFolderOpen className="size-4 shrink-0 text-amber-500" />
            {name}
        </Link>
    );
}
