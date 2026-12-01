"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const initialRefreshDelayMs = 2_000;
const maxRefreshDelayMs = 30_000;

// Re-reads the page while it waits on work nothing pushes to it, such as the
// background worker's hand-over of a notice. The delay doubles up to a ceiling,
// so a tab left open while the worker is down does not keep re-rendering the
// page every few seconds.
export function useRefreshWhile(isWaiting: boolean) {
    const router = useRouter();

    useEffect(() => {
        if (!isWaiting) {
            return;
        }

        let delayMs = initialRefreshDelayMs;
        let timeoutId: ReturnType<typeof setTimeout>;

        const scheduleRefresh = () => {
            timeoutId = setTimeout(() => {
                router.refresh();
                delayMs = Math.min(delayMs * 2, maxRefreshDelayMs);
                scheduleRefresh();
            }, delayMs);
        };

        scheduleRefresh();

        return () => clearTimeout(timeoutId);
    }, [isWaiting, router]);
}
