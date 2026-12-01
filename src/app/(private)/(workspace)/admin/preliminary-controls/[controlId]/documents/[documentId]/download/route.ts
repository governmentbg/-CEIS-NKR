import { notFound } from "next/navigation";
import { NextResponse } from "next/server";

import {
    getPreliminaryControlDocumentDownloadUrl,
    preliminaryControlAuthorizationService,
} from "@/modules/preliminary-control";

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ controlId: string; documentId: string }> },
) {
    await preliminaryControlAuthorizationService.requirePreliminaryControlManageAll();

    const { controlId, documentId } = await params;

    const result = await getPreliminaryControlDocumentDownloadUrl({
        controlId,
        documentId,
    });

    if (!result.isSuccess) {
        notFound();
    }

    return NextResponse.redirect(result.value.url, 302);
}
