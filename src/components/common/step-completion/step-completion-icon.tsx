"use client";

import { IconCircleCheckFilled, IconPencil } from "@tabler/icons-react";
import type * as React from "react";

import { useTranslator } from "@/building-blocks/application/localization-client";
import { cn, tw } from "@/components/lib/utils";
import { type StepCompletion, stepCompletionKeywords } from "./step-completion";

const stateIcons: Readonly<
    Record<
        StepCompletion,
        {
            readonly Icon: React.ComponentType<{
                className?: string;
                "aria-hidden"?: boolean;
            }>;
            readonly colorClassName: string;
        }
    >
> = {
    inProgress: { Icon: IconPencil, colorClassName: tw`text-orange-600` },
    complete: {
        Icon: IconCircleCheckFilled,
        colorClassName: tw`text-success-900`,
    },
    locked: {
        Icon: IconCircleCheckFilled,
        colorClassName: tw`text-muted-foreground/60`,
    },
};

const slotClassName = tw`size-4 shrink-0`;

/**
 * A step's completion marker for a step navigation. `null` renders an empty
 * slot of the same width, so the labels of steps that carry no state stay
 * aligned with the rest. The tooltip belongs on the focusable control that
 * carries the icon; see `StepCompletionTooltip`.
 */
export function StepCompletionIcon({
    state,
    className,
}: {
    readonly state: StepCompletion | null;
    readonly className?: string;
}) {
    const t = useTranslator();

    if (state === null) {
        return <span aria-hidden className={cn(slotClassName, className)} />;
    }

    const { Icon, colorClassName } = stateIcons[state];

    return (
        <span
            aria-label={t(stepCompletionKeywords[state])}
            className={cn("inline-flex", slotClassName, className)}
            role="img"
        >
            <Icon aria-hidden className={cn(slotClassName, colorClassName)} />
        </span>
    );
}
