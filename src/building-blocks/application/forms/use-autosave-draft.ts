"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import type { Result, ResultError } from "../../domain/result";
import { useTranslator } from "../localization/client";
import type { Keyword } from "../localization/keywords";
import { formValidationService } from "./form-error-service";

const DEFAULT_DEBOUNCE_MS = 500;

type UseAutosaveDraftOptions<TInput> = {
    readonly action: (input: TInput) => Promise<Result>;
    readonly successMessage: Keyword;
    readonly debounceMs?: number;
};

export function useAutosaveDraft<TInput>({
    action,
    successMessage,
    debounceMs = DEFAULT_DEBOUNCE_MS,
}: UseAutosaveDraftOptions<TInput>) {
    const t = useTranslator();
    const [isPending, startTransition] = useTransition();
    const [error, setError] = useState<ResultError | null>(null);

    const pendingInput = useRef<TInput | null>(null);
    const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isSaving = useRef(false);
    const queuedInput = useRef<TInput | null>(null);
    // Resolves when the current write chain (in-flight save plus any queued
    // follow-up) has fully settled; null when nothing is being written. `flush`
    // awaits this so navigation can wait for edits to persist.
    const settled = useRef<Promise<void> | null>(null);
    const lastSaveFailed = useRef(false);
    const actionRef = useRef(action);
    actionRef.current = action;

    const runSave = useCallback(
        async (input: TInput): Promise<void> => {
            // Single-flight: never let two saves for the same draft be in flight
            // at once. Overlapping writes can reach the database out of order
            // (network jitter), and a stale write landing last would silently
            // revert newer edits. Holding the newest input until the current
            // save settles guarantees writes leave the client in submission
            // order, so the server never sees a concurrent pair to reorder.
            if (isSaving.current) {
                queuedInput.current = input;
                return;
            }

            isSaving.current = true;

            const result = await actionRef.current(input);

            if (result.isSuccess) {
                lastSaveFailed.current = false;
                setError(null);
                toast.success(t(successMessage));
            } else {
                lastSaveFailed.current = true;
                setError(result.error);
                // Autosave fires on every debounced change, so a field the user
                // has not finished editing yet is routinely invalid. Surface
                // validation issues inline (via the form error context) only,
                // and reserve toasts for non-validation failures the inline UI
                // can't show (missing record, illegal state transition,
                // outages).
                formValidationService.showToastError(result.error, t, true);
            }

            isSaving.current = false;

            // Drain the newest edit that arrived while this save was in flight,
            // once, in order — so `flush` awaits the queued write too.
            if (queuedInput.current !== null) {
                const next = queuedInput.current;
                queuedInput.current = null;
                await runSave(next);
            }
        },
        [successMessage, t],
    );

    const save = useCallback(
        (input: TInput) => {
            const chain = runSave(input);
            // An overlapping save is absorbed into the in-flight chain via the
            // queue, and that chain only resolves once the queue is drained —
            // so keep tracking it. Replacing it with the overlapping call's
            // already-resolved promise would let `flush` return while writes
            // are still in flight.
            if (settled.current === null) {
                settled.current = chain.finally(() => {
                    if (!isSaving.current && queuedInput.current === null) {
                        settled.current = null;
                    }
                });
            }
            startTransition(async () => {
                await chain;
            });
        },
        [runSave],
    );

    const scheduleSave = useCallback(
        (input: TInput) => {
            pendingInput.current = input;
            if (timeout.current) {
                clearTimeout(timeout.current);
            }
            timeout.current = setTimeout(() => {
                if (pendingInput.current !== null) {
                    const input = pendingInput.current;
                    pendingInput.current = null;
                    save(input);
                }
            }, debounceMs);
        },
        [debounceMs, save],
    );

    // Persist the newest edit immediately (cancelling the debounce) and resolve
    // once every write has settled. Callers await this before navigating away so
    // the next view reads persisted data instead of a stale snapshot. `runSave`
    // awaits its own queued follow-up recursively, so the tracked chain does not
    // resolve until the queue is fully drained — a single await suffices. Resolves
    // false when the last write failed, so a caller that reads the stored answers
    // (export, submit) can stop instead of acting on a stale draft.
    const flush = useCallback(async (): Promise<boolean> => {
        if (timeout.current) {
            clearTimeout(timeout.current);
            timeout.current = null;
        }
        if (pendingInput.current !== null) {
            const input = pendingInput.current;
            pendingInput.current = null;
            save(input);
        }
        await settled.current;

        return !lastSaveFailed.current;
    }, [save]);

    useEffect(
        () => () => {
            if (timeout.current) {
                clearTimeout(timeout.current);
            }
            // On unmount, flush the newest unpersisted edit so it is not
            // silently dropped. When a save is in flight, its own settle handler
            // already drains any `queuedInput` in order, so firing here would
            // create the very concurrent, out-of-order write this hook prevents
            // — leave it to that handler. Only when nothing is in flight do we
            // fire the pending debounced edit directly (the component is gone,
            // so its response must not run state updates on an unmounted
            // component; hence the raw action, not `save`).
            if (!isSaving.current && pendingInput.current !== null) {
                void actionRef.current(pendingInput.current);
            }
            pendingInput.current = null;
        },
        [],
    );

    return { error, isPending, scheduleSave, flush };
}
