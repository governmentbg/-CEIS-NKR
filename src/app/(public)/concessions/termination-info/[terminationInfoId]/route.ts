import { notFound } from "next/navigation";
import { NextResponse } from "next/server";

import {
    getPublicConcessionTerminationInfoDocumentDownloadUrl,
    getPublicConcessionTerminationInfoDocumentDownloadUrlSchema,
} from "@/modules/concessions";

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ terminationInfoId: string }> },
) {
    // A malformed uuid would reach the database as one, so the id is parsed
    // before any lookup and a bad path becomes a 404 rather than a 500.
    const parsedParams =
        getPublicConcessionTerminationInfoDocumentDownloadUrlSchema.safeParse(
            await params,
        );

    if (!parsedParams.success) {
        notFound();
    }

    const result = await getPublicConcessionTerminationInfoDocumentDownloadUrl(
        parsedParams.data,
    );

    if (!result.isSuccess) {
        notFound();
    }

    const response = NextResponse.redirect(result.value.url, 302);
    // The target is a short-lived presigned url, so no cache along the way may
    // keep the redirect and later replay an expired or foreign signature.
    response.headers.set("Cache-Control", "no-store");

    return response;
}
