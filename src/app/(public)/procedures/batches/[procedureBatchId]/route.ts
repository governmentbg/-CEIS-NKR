import { notFound } from "next/navigation";
import { NextResponse } from "next/server";

import {
    getPublicProcedureBatchClosingDocumentDownloadUrl,
    getPublicProcedureBatchClosingDocumentDownloadUrlSchema,
} from "@/modules/procedures";

// Anonymous by design, like every handler in the (public) route group. The only
// file it hands out is the closing document of a registry file, and only once
// the file is closed; the use case enforces that and reports anything else as
// absent rather than forbidden, so an anonymous caller learns nothing about an
// open file.
export async function GET(
    _request: Request,
    { params }: { params: Promise<{ procedureBatchId: string }> },
) {
    // A malformed uuid would reach the database as one, so the id is parsed
    // before any lookup and a bad path becomes a 404 rather than a 500.
    const parsedParams =
        getPublicProcedureBatchClosingDocumentDownloadUrlSchema.safeParse(
            await params,
        );

    if (!parsedParams.success) {
        notFound();
    }

    const result = await getPublicProcedureBatchClosingDocumentDownloadUrl(
        parsedParams.data,
    );

    if (!result.isSuccess) {
        notFound();
    }

    return NextResponse.redirect(result.value.url, 302);
}
