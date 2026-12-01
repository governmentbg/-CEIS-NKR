import { notFound } from "next/navigation";
import { NextResponse } from "next/server";

import { getProcedureBatchClosingDocumentDownloadUrl } from "@/modules/procedures";

// Private, unlike the handlers in the (public) route group: while the registry
// file is open its closing document can still be replaced and is not yet
// published, so only whoever manages the file may download it, which the use
// case enforces by the file's concedent. Once the file is closed the anonymous
// handler under (public)/procedures/batches serves the same document.
export async function GET(
    _request: Request,
    {
        params,
    }: { params: Promise<{ organizationId: string; procedureId: string }> },
) {
    const { organizationId, procedureId } = await params;

    const result = await getProcedureBatchClosingDocumentDownloadUrl({
        organizationId,
        procedureId,
    });

    if (!result.isSuccess) {
        notFound();
    }

    return NextResponse.redirect(result.value.url, 302);
}
