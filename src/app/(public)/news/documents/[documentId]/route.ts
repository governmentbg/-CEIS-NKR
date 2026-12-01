import { notFound } from "next/navigation";
import { NextResponse } from "next/server";
import { documentService } from "@/building-blocks/document";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { getNewsArticleVisibilityById } from "@/modules/news";

const requiredPermission = {
    news: [authorizationPermissions.news.manageAll],
} as const;

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ documentId: string }> },
) {
    const { documentId } = await params;

    const scopeId = await documentService.getScopeId(documentId);

    if (!scopeId.isSuccess || scopeId.value === null) {
        return notFound();
    }

    const article = await getNewsArticleVisibilityById(scopeId.value);

    if (!article) {
        return notFound();
    }

    if (!article.isPublic) {
        await authorizationService.requirePermissions({
            permissions: requiredPermission,
        });
    }

    const result = await documentService.createPresignedDownloadUrl(documentId);

    if (!result.isSuccess) {
        notFound();
    }

    return NextResponse.redirect(result.value.url, 302);
}
