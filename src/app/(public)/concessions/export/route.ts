import type { NextRequest } from "next/server";

import { buildContentDispositionHeader } from "@/building-blocks/document";
import {
    exportPublicConcessionsRegisterToCsv,
    exportPublicConcessionsRegisterToExcel,
} from "@/modules/public-concessions";

const exportFormat = {
    excel: "xlsx",
    csv: "csv",
} as const;

const contentTypeByFormat: Record<string, string> = {
    [exportFormat.excel]:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    [exportFormat.csv]: "text/csv; charset=utf-8",
};

// Keeps the first value of a repeated parameter, matching how the register
// screen itself collapses its search parameters, so a crafted URL cannot make
// the exported rows differ from the rows the same URL renders.
function toFirstValueSearchParams(
    searchParams: URLSearchParams,
): Record<string, string | undefined> {
    const collapsed: Record<string, string | undefined> = {};

    for (const [key, value] of searchParams) {
        if (!Object.hasOwn(collapsed, key)) {
            collapsed[key] = value;
        }
    }

    return collapsed;
}

export async function GET(request: NextRequest): Promise<Response> {
    const format = request.nextUrl.searchParams.get("format");

    if (format !== exportFormat.excel && format !== exportFormat.csv) {
        return new Response(null, { status: 400 });
    }

    const searchParams = toFirstValueSearchParams(request.nextUrl.searchParams);
    const { fileName, content, isTruncated } =
        format === exportFormat.excel
            ? await exportPublicConcessionsRegisterToExcel(searchParams)
            : await exportPublicConcessionsRegisterToCsv(searchParams);

    return new Response(new Uint8Array(content), {
        headers: {
            "Content-Type": contentTypeByFormat[format],
            "Content-Length": String(content.byteLength),
            "Content-Disposition": buildContentDispositionHeader(fileName),
            // The export is generated fresh from live, already-public register
            // data, so nothing along the way may serve a stale cached copy.
            "Cache-Control": "no-store",
            ...(isTruncated ? { "X-Export-Truncated": "true" } : {}),
        },
    });
}
