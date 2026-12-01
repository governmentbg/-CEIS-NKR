import { notFound } from "next/navigation";
import { NextResponse } from "next/server";

import {
    getPublicComplaintDecisionDocumentDownloadUrl,
    getPublicComplaintDecisionDocumentDownloadUrlSchema,
} from "@/modules/procedures";

// Anonymous by design, like every handler in the (public) route group. It hands
// out a reviewing body's decision or ruling under the same rule as the
// complaint PDF; the use case reports anything else as absent rather than
// forbidden.
export async function GET(
    _request: Request,
    { params }: { params: Promise<{ decisionId: string }> },
) {
    const { decisionId } = await params;

    const parsedParams =
        getPublicComplaintDecisionDocumentDownloadUrlSchema.safeParse({
            decisionId,
        });

    if (!parsedParams.success) {
        notFound();
    }

    const result = await getPublicComplaintDecisionDocumentDownloadUrl(
        parsedParams.data,
    );

    if (!result.isSuccess) {
        notFound();
    }

    return NextResponse.redirect(result.value.url, 302);
}
