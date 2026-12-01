import type { NextRequest } from "next/server";

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { exportApplicationLog } from "@/modules/core";

const viewApplicationLogPermission = {
    registry: [authorizationPermissions.registry.viewAudit],
} as const;

const spreadsheetContentType =
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export async function GET(request: NextRequest): Promise<Response> {
    // The screen already gates on this permission, but the route is reachable
    // on its own, so it re-checks rather than trusting the referring page.
    await authorizationService.requirePermissions({
        permissions: viewApplicationLogPermission,
    });

    const { fileName, content, isTruncated } = await exportApplicationLog(
        toFirstValueSearchParams(request.nextUrl.searchParams),
    );

    return new Response(new Uint8Array(content), {
        headers: {
            "Content-Type": spreadsheetContentType,
            "Content-Length": String(content.byteLength),
            "Content-Disposition": buildContentDisposition(fileName),
            // The export reflects live log data and may contain personal data,
            // so no cache along the way may keep a copy of it.
            "Cache-Control": "no-store",
            ...(isTruncated ? { "X-Export-Truncated": "true" } : {}),
        },
    });
}

// Keeps the first value of a repeated parameter, matching how the screen itself
// collapses its search parameters, so a crafted URL cannot make the exported
// rows differ from the rows the same URL renders.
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

// The file name is localized and therefore non-ASCII, which a bare `filename`
// parameter cannot carry; RFC 5987 encoding is given alongside an ASCII
// fallback for clients that do not understand it.
function buildContentDisposition(fileName: string): string {
    const asciiFallback = fileName.replaceAll(/[^\x20-\x7E]/g, "_");

    return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}
