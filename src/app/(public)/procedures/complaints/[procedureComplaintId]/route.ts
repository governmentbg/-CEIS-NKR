import { notFound } from "next/navigation";
import { NextResponse } from "next/server";

import {
    getPublicComplaintDocumentDownloadUrl,
    getPublicComplaintDocumentDownloadUrlSchema,
} from "@/modules/procedures";

// Anonymous by design, like every handler in the (public) route group. The only
// file it hands out is the complaint PDF, and only once the complaint is
// PUBLISHED on a procedure that is itself public; the use case enforces both and
// reports anything else as absent rather than forbidden, so an anonymous caller
// learns nothing about it. Accompanying documents stay behind the authenticated
// download action.
export async function GET(
    _request: Request,
    { params }: { params: Promise<{ procedureComplaintId: string }> },
) {
    const { procedureComplaintId } = await params;

    // The segment comes straight from the URL, so a malformed uuid is rejected
    // before any lookup runs.
    const parsedParams = getPublicComplaintDocumentDownloadUrlSchema.safeParse({
        procedureComplaintId,
    });

    if (!parsedParams.success) {
        notFound();
    }

    const result = await getPublicComplaintDocumentDownloadUrl(
        parsedParams.data,
    );

    if (!result.isSuccess) {
        notFound();
    }

    return NextResponse.redirect(result.value.url, 302);
}
