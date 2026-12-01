import { getEauthServiceProviderMetadata } from "@/building-blocks/infrastructure/authentication";

export const dynamic = "force-dynamic";

export function GET() {
    return new Response(getEauthServiceProviderMetadata(), {
        headers: {
            "content-type": "application/xml; charset=utf-8",
            "cache-control": "no-store",
        },
    });
}
