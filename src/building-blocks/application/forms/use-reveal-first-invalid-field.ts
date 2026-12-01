"use client";

import { type RefObject, useEffect, useEffectEvent } from "react";
import type { ResultError } from "../../domain/result";

const INVALID_FIELD_SELECTOR =
    '[aria-invalid="true"], [data-slot="field-error"]';

export function useRevealFirstInvalidField(
    formRef: RefObject<HTMLFormElement | null>,
    error: ResultError | null,
    isSubmissionCurrent: () => boolean,
) {
    const isErrorForCurrentState = useEffectEvent(isSubmissionCurrent);

    useEffect(() => {
        if (!error?.issues?.length || !isErrorForCurrentState()) {
            return;
        }

        const firstInvalid = formRef.current?.querySelector<HTMLElement>(
            INVALID_FIELD_SELECTOR,
        );

        firstInvalid?.scrollIntoView({ behavior: "smooth", block: "center" });

        if (firstInvalid?.getAttribute("aria-invalid") === "true") {
            firstInvalid.focus({ preventScroll: true });
        }
    }, [formRef, error]);
}
