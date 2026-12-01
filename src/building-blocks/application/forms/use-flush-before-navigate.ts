"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

type UseFlushBeforeNavigateOptions = {
    readonly flush: () => Promise<unknown>;
    readonly enabled?: boolean;
};

// Same-document, left-click, unmodified anchor navigations are the ones Next's
// client router handles; anything else (new tab, download, external) should go
// through the browser untouched.
function isGuardableAnchorClick(
    event: MouseEvent,
    anchor: HTMLAnchorElement,
): boolean {
    if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
    ) {
        return false;
    }

    if (anchor.target && anchor.target !== "_self") {
        return false;
    }

    if (anchor.hasAttribute("download")) {
        return false;
    }

    const url = new URL(anchor.href, window.location.href);
    if (url.origin !== window.location.origin) {
        return false;
    }

    const destination = `${url.pathname}${url.search}`;
    const current = `${window.location.pathname}${window.location.search}`;
    return destination !== current;
}

/**
 * Persists pending autosave edits before an in-app navigation completes. While
 * enabled, an in-app link click is intercepted, `flush` is awaited (so the edit
 * reaches the server), then the client router navigates — guaranteeing the next
 * view reads persisted data rather than a stale snapshot. The autosave hook's
 * unmount cleanup additionally fires the newest pending edit on React unmount
 * (SPA navigation that removes the form). A full page unload (reload, tab
 * close, external link) does not run React cleanup, so no flush happens there;
 * `useUnsavedChangesGuard`'s `beforeunload` prompt only warns the user and
 * does not guarantee persistence.
 */
export function useFlushBeforeNavigate({
    flush,
    enabled = true,
}: UseFlushBeforeNavigateOptions) {
    const router = useRouter();
    const flushRef = useRef(flush);
    flushRef.current = flush;

    useEffect(() => {
        if (!enabled) {
            return;
        }

        function handleClick(event: MouseEvent) {
            const anchor = (event.target as Element | null)?.closest("a");
            if (!anchor || !isGuardableAnchorClick(event, anchor)) {
                return;
            }

            event.preventDefault();
            const url = new URL(anchor.href, window.location.href);
            const destination = `${url.pathname}${url.search}${url.hash}`;
            void flushRef.current().finally(() => {
                router.push(destination);
            });
        }

        // Capture phase so the flush runs before Next's Link click handler.
        document.addEventListener("click", handleClick, true);
        return () => document.removeEventListener("click", handleClick, true);
    }, [enabled, router]);
}
