import { notFound } from "next/navigation";
import { NextResponse } from "next/server";
import { documentService } from "@/building-blocks/document";
import {
    getPublicContentItemVisibilityByPageId,
    publicContentAuthorizationService,
} from "@/modules/content-library";

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ documentId: string }> },
) {
    const { documentId } = await params;

    const scopeId = await documentService.getScopeId(documentId);

    if (!scopeId.isSuccess || scopeId.value === null) {
        return notFound();
    }

    const page = await getPublicContentItemVisibilityByPageId(scopeId.value);

    if (!page?.isPublic) {
        await publicContentAuthorizationService.requirePublicContentManageAll();
    }

    const result = await documentService.createPresignedDownloadUrl(documentId);

    if (!result.isSuccess) {
        notFound();
    }

    return NextResponse.redirect(result.value.url, 302);
}
