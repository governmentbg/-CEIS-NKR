"use client";

import { useEffect, useState } from "react";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { cn } from "@/components/lib/utils";

type CountedValue = React.ComponentProps<"input">["value"];

type NkrCharacterCountProps = {
    readonly id: string;
    readonly controlId: string;
    readonly limit: number;
    readonly value: CountedValue;
    readonly defaultValue: CountedValue;
};

function textLength(value: CountedValue): number {
    return String(value ?? "").length;
}

function findCountedControl(controlId: string) {
    const element = document.getElementById(controlId);

    return element instanceof HTMLInputElement ||
        element instanceof HTMLTextAreaElement
        ? element
        : null;
}

function NkrCharacterCount({
    id,
    controlId,
    limit,
    value,
    defaultValue,
}: NkrCharacterCountProps) {
    const t = useTranslator();
    const isControlled = value !== undefined;
    const [uncontrolledLength, setUncontrolledLength] = useState(() =>
        textLength(defaultValue),
    );

    useEffect(() => {
        const control = isControlled ? null : findCountedControl(controlId);

        if (!control) {
            return;
        }

        const form = control.form;
        const followValue = () => setUncontrolledLength(control.value.length);
        // `reset` fires before the browser restores the control, so the
        // restored value is read on the next task. A microtask would still run
        // ahead of the restore when a reset button dispatches the event.
        let pendingReset: ReturnType<typeof setTimeout> | undefined;
        const followReset = () => {
            clearTimeout(pendingReset);
            pendingReset = setTimeout(followValue);
        };

        followValue();
        control.addEventListener("input", followValue);
        form?.addEventListener("reset", followReset);

        return () => {
            clearTimeout(pendingReset);
            control.removeEventListener("input", followValue);
            form?.removeEventListener("reset", followReset);
        };
    }, [controlId, isControlled]);

    const length = isControlled ? textLength(value) : uncontrolledLength;
    const isOverLimit = length > limit;

    return (
        <p
            id={id}
            data-slot="field-character-count"
            data-over-limit={isOverLimit || undefined}
            className={cn(
                "shrink-0 text-xs/relaxed font-medium text-muted-foreground tabular-nums group-has-disabled/field:hidden",
                isOverLimit && "font-bold text-destructive",
            )}
        >
            <span aria-hidden="true">
                {length}/{limit}
            </span>
            <span className="sr-only">
                {t(str.core.field.characterCount, {
                    count: length,
                    max: limit,
                })}
            </span>
        </p>
    );
}

function NkrCharacterCountRow({
    children,
    ...characterCount
}: NkrCharacterCountProps & { readonly children: React.ReactNode }) {
    return (
        <div className="flex items-start gap-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1">{children}</div>
            <NkrCharacterCount {...characterCount} />
        </div>
    );
}

export { NkrCharacterCountRow };
