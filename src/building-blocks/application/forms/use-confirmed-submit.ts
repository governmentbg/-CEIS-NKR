"use client";

import { useRef, useState } from "react";

// Holds a submit back until the user confirms it, then replays it on the same
// form element so the wrapped handler still receives a real submit event.
export function useConfirmedSubmit(
    onSubmit: (event: React.FormEvent<HTMLFormElement>) => void,
    isConfirmationRequired: boolean,
) {
    const [pendingForm, setPendingForm] = useState<HTMLFormElement | null>(
        null,
    );
    const isConfirmedRef = useRef(false);

    function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        if (isConfirmationRequired && !isConfirmedRef.current) {
            event.preventDefault();
            setPendingForm(event.currentTarget);
            return;
        }

        isConfirmedRef.current = false;
        onSubmit(event);
    }

    function confirm() {
        isConfirmedRef.current = true;
        setPendingForm(null);
        pendingForm?.requestSubmit();
    }

    function cancel() {
        setPendingForm(null);
    }

    return {
        onSubmit: handleSubmit,
        isConfirmationOpen: pendingForm !== null,
        confirm,
        cancel,
    };
}
