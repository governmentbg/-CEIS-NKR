"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const DEFAULT_COMMIT_DELAY_MS = 300;

interface BufferedValue {
    readonly value: string;
    onChange(next: string): void;
    onBlur(): void;
}

// Keeps keystrokes local so fast typing does not push a new answers object into
// the form on every character (which re-renders and re-evaluates every field).
// The value is committed upstream on a short debounce, and immediately on blur,
// so autosave and cross-field visibility still see it. When the upstream value
// changes from outside (a binding, a reset), it overrides the local buffer.
export function useBufferedValue(
    upstreamValue: string,
    commit: (next: string) => void,
    commitDelayMs: number = DEFAULT_COMMIT_DELAY_MS,
): BufferedValue {
    const [localValue, setLocalValue] = useState(upstreamValue);
    const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
    const commitRef = useRef(commit);
    commitRef.current = commit;

    // The last value this hook pushed upstream. An upstream change that does not
    // match it came from elsewhere and must replace the local buffer.
    const lastCommitted = useRef(upstreamValue);

    const clearPending = useCallback(() => {
        if (timeout.current) {
            clearTimeout(timeout.current);
            timeout.current = null;
        }
    }, []);

    useEffect(() => {
        if (upstreamValue !== lastCommitted.current) {
            clearPending();
            lastCommitted.current = upstreamValue;
            setLocalValue(upstreamValue);
        }
    }, [upstreamValue, clearPending]);

    const onChange = useCallback(
        (next: string) => {
            setLocalValue(next);
            clearPending();
            timeout.current = setTimeout(() => {
                lastCommitted.current = next;
                commitRef.current(next);
            }, commitDelayMs);
        },
        [clearPending, commitDelayMs],
    );

    const onBlur = useCallback(() => {
        clearPending();
        if (localValue !== lastCommitted.current) {
            lastCommitted.current = localValue;
            commitRef.current(localValue);
        }
    }, [clearPending, localValue]);

    // The newest keystroke, so an unmount before the debounce fires (e.g. a tab
    // switch straight after typing) still commits it instead of dropping it.
    const pendingValue = useRef(localValue);
    pendingValue.current = localValue;

    useEffect(
        () => () => {
            if (timeout.current) {
                clearTimeout(timeout.current);
            }
            if (pendingValue.current !== lastCommitted.current) {
                lastCommitted.current = pendingValue.current;
                commitRef.current(pendingValue.current);
            }
        },
        [],
    );

    return { value: localValue, onChange, onBlur };
}
