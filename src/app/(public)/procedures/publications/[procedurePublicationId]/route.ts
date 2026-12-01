import { notFound } from "next/navigation";
import { NextResponse } from "next/server";

import {
    getPublicPublicationDocumentDownloadUrl,
    getPublicPublicationDocumentDownloadUrlSchema,
} from "@/modules/procedures";

export async function GET(
    request: Request,
    { params }: { params: Promise<{ procedurePublicationId: string }> },
) {
    // A malformed uuid would reach the database as one, so the id is parsed
    // before any lookup and a bad path becomes a 404 rather than a 500.
    const parsedParams =
        getPublicPublicationDocumentDownloadUrlSchema.safeParse({
            ...(await params),
            variant:
                new URL(request.url).searchParams.get("variant") ?? undefined,
        });

    if (!parsedParams.success) {
        notFound();
    }

    const result = await getPublicPublicationDocumentDownloadUrl(
        parsedParams.data,
    );

    if (!result.isSuccess) {
        notFound();
    }

    return NextResponse.redirect(result.value.url, 302);
}
