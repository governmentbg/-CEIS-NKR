"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

type UseUnsavedChangesGuardOptions = {
    readonly isDirty: boolean;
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
 * Guards navigation away from a dirty form. While `isDirty` is true, clicking an
 * in-app link opens a confirmation dialog instead of navigating, and a full page
 * unload (reload, tab close, address bar, external link) triggers the browser's
 * native unsaved-changes prompt. Client navigation only proceeds once the user
 * confirms the discard. Also guards the intentional discard action (e.g. a
 * Cancel button) via `guard`.
 *
 * Not intercepted: in-app browser back/forward (`popstate`, which fires after
 * the URL has already changed so it cannot be cancelled cleanly) and
 * programmatic navigation (`router.push`/`router.back` from a button rather than
 * an anchor). Route such flows through `guard`.
 */
export function useUnsavedChangesGuard({
    isDirty,
}: UseUnsavedChangesGuardOptions) {
    const router = useRouter();
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const pendingActionRef = useRef<(() => void) | null>(null);

    const guard = useCallback(
        (action: () => void) => {
            if (!isDirty) {
                action();
                return;
            }

            pendingActionRef.current = action;
            setIsDialogOpen(true);
        },
        [isDirty],
    );

    const confirmDiscard = useCallback(() => {
        const action = pendingActionRef.current;
        pendingActionRef.current = null;
        setIsDialogOpen(false);
        action?.();
    }, []);

    const keepEditing = useCallback(() => {
        pendingActionRef.current = null;
        setIsDialogOpen(false);
    }, []);

    useEffect(() => {
        if (!isDirty) {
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
            pendingActionRef.current = () => router.push(destination);
            setIsDialogOpen(true);
        }

        // Capture phase so the guard runs before Next's Link click handler.
        document.addEventListener("click", handleClick, true);
        return () => document.removeEventListener("click", handleClick, true);
    }, [isDirty, router]);

    useEffect(() => {
        if (!isDirty) {
            return;
        }

        function handleBeforeUnload(event: BeforeUnloadEvent) {
            // preventDefault covers modern browsers; returnValue is required by
            // older Chrome/Safari/Firefox to actually show the native prompt.
            event.preventDefault();
            event.returnValue = true;
        }

        window.addEventListener("beforeunload", handleBeforeUnload);
        return () =>
            window.removeEventListener("beforeunload", handleBeforeUnload);
    }, [isDirty]);

    return {
        isDialogOpen,
        setDialogOpenAction: setIsDialogOpen,
        guard,
        confirmDiscard,
        keepEditing,
    };
}
