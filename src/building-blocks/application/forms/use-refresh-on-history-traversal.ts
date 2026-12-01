"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

let traversalDestination: string | null = null;

// Registered once for the browser session rather than by the mounted form:
// Back and Forward land on a form before it mounts, so only a listener that
// outlives the form can tell it how it was reached.
if (typeof window !== "undefined") {
    window.addEventListener("popstate", () => {
        traversalDestination = window.location.href;
    });
}

function wasReachedByHistoryTraversal(): boolean {
    return (
        typeof window !== "undefined" &&
        traversalDestination === window.location.href
    );
}

/**
 * Back and Forward restore a page from the client router cache, so a form that
 * autosaves comes back holding the data of its earlier visit, and the next edit
 * would save that snapshot over everything stored since. A form shown that way
 * re-reads its route from the server, and this reports true until the stored
 * data has arrived so the caller can lock the form meanwhile.
 */
export function useRefreshOnHistoryTraversal(): boolean {
    const router = useRouter();
    const [, startTransition] = useTransition();
    const [traversalCount, setTraversalCount] = useState(() =>
        wasReachedByHistoryTraversal() ? 1 : 0,
    );
    const [refreshedTraversalCount, setRefreshedTraversalCount] = useState(0);

    useEffect(() => {
        const countTraversal = () => setTraversalCount((count) => count + 1);

        window.addEventListener("popstate", countTraversal);
        return () => window.removeEventListener("popstate", countTraversal);
    }, []);

    useEffect(() => {
        if (traversalCount === 0) {
            return;
        }

        traversalDestination = null;
        // The refreshed route and the unlock commit together, so the form is
        // never editable while it still shows the restored snapshot. Counting
        // the traversals keeps it locked when another one lands mid-refresh.
        startTransition(() => {
            router.refresh();
            setRefreshedTraversalCount(traversalCount);
        });
    }, [traversalCount, router]);

    return traversalCount !== refreshedTraversalCount;
}
