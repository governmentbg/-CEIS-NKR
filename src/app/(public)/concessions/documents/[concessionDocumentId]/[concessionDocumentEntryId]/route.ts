import { notFound } from "next/navigation";
import { NextResponse } from "next/server";

import {
    getConcessionDocumentEntryDownloadUrl,
    getConcessionDocumentEntryDownloadUrlSchema,
} from "@/modules/concessions";

export async function GET(
    _request: Request,
    {
        params,
    }: {
        params: Promise<{
            concessionDocumentId: string;
            concessionDocumentEntryId: string;
        }>;
    },
) {
    // A malformed uuid would reach the database as one, so the ids are parsed
    // before any lookup and a bad path becomes a 404 rather than a 500.
    const parsedParams = getConcessionDocumentEntryDownloadUrlSchema.safeParse(
        await params,
    );

    if (!parsedParams.success) {
        notFound();
    }

    const result = await getConcessionDocumentEntryDownloadUrl({
        concessionDocumentId: parsedParams.data.concessionDocumentId,
        concessionDocumentEntryId: parsedParams.data.concessionDocumentEntryId,
        // This endpoint is anonymous by design: a version the use case does not
        // consider publicly downloadable must look absent rather than
        // forbidden, so an anonymous caller learns nothing about it. notFound()
        // throws, which aborts before any download url is minted.
        authorizeManagement: async () => notFound(),
    });

    if (!result.isSuccess) {
        notFound();
    }

    const response = NextResponse.redirect(result.value.url, 302);
    // The target is a short-lived presigned url, so no cache along the way may
    // keep the redirect and later replay an expired or foreign signature.
    response.headers.set("Cache-Control", "no-store");

    return response;
}
