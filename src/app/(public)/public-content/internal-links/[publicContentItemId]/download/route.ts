import { uuIdSchema } from "@/building-blocks/application/validation";
import {
    buildContentDispositionHeader,
    createZipDownloadStream,
} from "@/building-blocks/document";
import {
    collectPublicFolderFiles,
    FolderDownloadLimitExceededError,
    getFolder,
    getPublicContentItemFolderLink,
    publicContentAuthorizationService,
} from "@/modules/content-library";

function notFoundResponse(): Response {
    return new Response(null, { status: 404 });
}

export async function GET(
    request: Request,
    { params }: { params: Promise<{ publicContentItemId: string }> },
) {
    const { publicContentItemId } = await params;
    const folderId = new URL(request.url).searchParams.get("folderId");

    const publicContentItemIdResult = uuIdSchema.safeParse(publicContentItemId);
    const folderIdResult = uuIdSchema.safeParse(folderId);
    if (!publicContentItemIdResult.success || !folderIdResult.success) {
        return notFoundResponse();
    }

    const item = await getPublicContentItemFolderLink(
        publicContentItemIdResult.data,
    );
    if (!item) {
        return notFoundResponse();
    }

    const folder = await getFolder(folderIdResult.data);
    if (!folder?.isPublic) {
        return notFoundResponse();
    }

    if (!item.isPublic) {
        await publicContentAuthorizationService.requirePublicContentManageAll();
    }

    let entries: Awaited<ReturnType<typeof collectPublicFolderFiles>>;
    try {
        entries = await collectPublicFolderFiles(folderIdResult.data);
    } catch (error) {
        if (error instanceof FolderDownloadLimitExceededError) {
            return new Response(null, { status: 413 });
        }
        throw error;
    }

    const streamResult = await createZipDownloadStream(entries);

    if (!streamResult.isSuccess) {
        return notFoundResponse();
    }

    return new Response(streamResult.value, {
        headers: {
            "Content-Type": "application/zip",
            "Content-Disposition": buildContentDispositionHeader(
                `${folder.name}.zip`,
            ),
        },
    });
}
