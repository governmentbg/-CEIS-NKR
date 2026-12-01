import { getSystemHealth } from "@/building-blocks/infrastructure/health";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
    const health = await getSystemHealth();

    return Response.json(health, {
        status: health.status === "up" ? 200 : 503,
        headers: { "Cache-Control": "no-store" },
    });
}
