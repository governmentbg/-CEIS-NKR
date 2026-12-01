import { redirectToCurrentConcedentWorkspace } from "@/modules/core";

export const dynamic = "force-dynamic";

export default async function ConcedentPage() {
    await redirectToCurrentConcedentWorkspace();
}
