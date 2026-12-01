import { notFound } from "next/navigation";
import { NextResponse } from "next/server";

import {
    getPublicSignedDecisionDownloadUrl,
    getPublicSignedDecisionDownloadUrlSchema,
} from "@/modules/procedures";

export async function GET(
    _request: Request,
    {
        params,
    }: {
        params: Promise<{ decisionKind: string; decisionId: string }>;
    },
) {
    const { decisionKind, decisionId } = await params;

    // Both segments come straight from the URL, so an unknown kind or a
    // malformed uuid is rejected before any lookup runs.
    const parsedParams = getPublicSignedDecisionDownloadUrlSchema.safeParse({
        kind: decisionKind,
        decisionId,
    });

    if (!parsedParams.success) {
        notFound();
    }

    const result = await getPublicSignedDecisionDownloadUrl(parsedParams.data);

    if (!result.isSuccess) {
        notFound();
    }

    return NextResponse.redirect(result.value.url, 302);
}
