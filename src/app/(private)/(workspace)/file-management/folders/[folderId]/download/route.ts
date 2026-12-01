import {
    buildContentDispositionHeader,
    createZipDownloadStream,
} from "@/building-blocks/document";
import {
    collectFolderFiles,
    FolderDownloadLimitExceededError,
    folderAuthorizationService,
} from "@/modules/content-library";

export async function GET(
    request: Request,
    { params }: { params: Promise<{ folderId: string }> },
) {
    const { folderId } = await params;
    const concedentOrganizationId = new URL(request.url).searchParams.get(
        "concedentOrganizationId",
    );

    const folder = await folderAuthorizationService.canManageFolderById(
        concedentOrganizationId,
        folderId,
    );

    let entries: Awaited<ReturnType<typeof collectFolderFiles>>;
    try {
        entries = await collectFolderFiles(folderId);
    } catch (error) {
        if (error instanceof FolderDownloadLimitExceededError) {
            return new Response(null, { status: 413 });
        }
        throw error;
    }

    const streamResult = await createZipDownloadStream(entries);

    if (!streamResult.isSuccess) {
        return new Response(null, { status: 404 });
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
