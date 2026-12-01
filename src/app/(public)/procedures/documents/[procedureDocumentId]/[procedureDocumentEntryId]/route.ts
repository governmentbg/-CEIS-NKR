import { notFound } from "next/navigation";
import { NextResponse } from "next/server";

import {
    getProcedureDocumentEntryDownloadUrl,
    getProcedureDocumentEntryDownloadUrlSchema,
} from "@/modules/procedures";

export async function GET(
    _request: Request,
    {
        params,
    }: {
        params: Promise<{
            procedureDocumentId: string;
            procedureDocumentEntryId: string;
        }>;
    },
) {
    // A malformed uuid would reach the database as one, so the ids are parsed
    // before any lookup and a bad path becomes a 404 rather than a 500.
    const parsedParams = getProcedureDocumentEntryDownloadUrlSchema.safeParse(
        await params,
    );

    if (!parsedParams.success) {
        notFound();
    }

    const result = await getProcedureDocumentEntryDownloadUrl({
        procedureDocumentId: parsedParams.data.procedureDocumentId,
        procedureDocumentEntryId: parsedParams.data.procedureDocumentEntryId,
        // This endpoint is anonymous by design: a version the use case does not
        // consider publicly downloadable must look absent rather than
        // forbidden, so an anonymous caller learns nothing about it. notFound()
        // throws, which aborts before any download url is minted.
        authorizeManagement: async () => notFound(),
    });

    if (!result.isSuccess) {
        notFound();
    }

    return NextResponse.redirect(result.value.url, 302);
}
