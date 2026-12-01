"use client";

import { useEffect } from "react";

// Drops a one-shot navigation flag from the address bar once the component it
// opened has mounted, so a refresh does not replay it. `history.replaceState`
// rather than `router.replace` because a re-render from the server would unmount
// what the flag is showing while the user is still reading it.
export function useConsumeSearchParam(name: string) {
    useEffect(() => {
        const url = new URL(window.location.href);

        if (!url.searchParams.has(name)) {
            return;
        }

        url.searchParams.delete(name);
        window.history.replaceState(
            null,
            "",
            `${url.pathname}${url.search}${url.hash}`,
        );
    }, [name]);
}
