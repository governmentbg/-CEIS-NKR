"use client";

import type * as React from "react";

import { useTranslator } from "@/building-blocks/application/localization-client";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { type StepCompletion, stepCompletionKeywords } from "./step-completion";

/**
 * Names a step's completion state in a tooltip on the focusable control that
 * carries the `StepCompletionIcon` (a step link or a submenu trigger). The
 * control becomes the tooltip trigger, so keyboard focus on it opens the
 * tooltip without adding a nested tab stop for the icon itself.
 */
export function StepCompletionTooltip({
    state,
    children,
}: {
    readonly state: StepCompletion | null;
    readonly children: React.ReactElement;
}) {
    const t = useTranslator();

    if (state === null) {
        return children;
    }

    return (
        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger render={children} />
                <TooltipContent side="right">
                    {t(stepCompletionKeywords[state])}
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
}
