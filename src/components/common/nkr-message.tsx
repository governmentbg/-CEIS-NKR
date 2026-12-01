"use client";

import {
    IconAlertTriangle,
    IconCircleCheck,
    IconExclamationCircle,
    IconInfoCircle,
} from "@tabler/icons-react";
import type * as React from "react";

import {
    type Keyword,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { cn, tw } from "@/components/lib/utils";
import {
    Alert,
    AlertAction,
    AlertDescription,
    AlertTitle,
} from "@/components/ui/alert";

type NkrMessageVariant = "info" | "success" | "warning" | "error";

const variantStyles: Record<NkrMessageVariant, string> = {
    info: tw`border-blue-200 bg-blue-50 text-blue-900 *:data-[slot=alert-description]:text-blue-900/80`,
    success: tw`border-green-200 bg-green-50 text-green-900 *:data-[slot=alert-description]:text-green-900/80`,
    warning: tw`border-amber-200 bg-amber-50 text-amber-900 *:data-[slot=alert-description]:text-amber-900/80`,
    error: tw`border-red-200 bg-red-50 text-red-900 *:data-[slot=alert-description]:text-red-900/80`,
};

const variantIcons: Record<
    NkrMessageVariant,
    React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>
> = {
    info: IconInfoCircle,
    success: IconCircleCheck,
    warning: IconAlertTriangle,
    error: IconExclamationCircle,
};

type NkrMessageProps = {
    /** Semantic tone of the message. Defaults to `info`. */
    readonly variant?: NkrMessageVariant;
    /** Localization keyword for the bold heading line. Optional. */
    readonly title?: Keyword;
    /**
     * Already-composed heading, for a title carrying an interpolated value the
     * caller resolved. Takes precedence over `title`.
     */
    readonly titleText?: string;
    /**
     * Localization keyword for the body text. Use this for simple messages;
     * for rich content (links, lists) pass `children` instead.
     */
    readonly description?: Keyword;
    /**
     * Rich message body. Rendered inside the description slot, alongside or
     * instead of `description`. Use when the message needs links or markup.
     */
    readonly children?: React.ReactNode;
    /** Optional action node (e.g. a button) pinned to the top-right corner. */
    readonly action?: React.ReactNode;
    /** Hide the leading variant icon. */
    readonly hideIcon?: boolean;
    /** Extra classes for the message container. */
    readonly className?: string;
};

/**
 * Reusable inline message built on the Alert primitive. Consumers pass
 * localization keywords for the title and description (translated internally,
 * like the other Nkr* components) and pick a semantic `variant` for the tone.
 */
function NkrMessage({
    variant = "info",
    title,
    titleText,
    description,
    children,
    action,
    hideIcon = false,
    className,
}: NkrMessageProps) {
    const t = useTranslator();
    const Icon = variantIcons[variant];

    return (
        <Alert className={cn(variantStyles[variant], className)}>
            {!hideIcon && <Icon aria-hidden />}
            {/* Title and action share one wrapping row: they sit side by side
                where both fit and the action drops beneath the title where they
                do not, rather than overlapping it on a narrow screen. */}
            {(titleText || title || action) && (
                <AlertTitle className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    {(titleText || title) && (
                        <span>{titleText ?? t(title as Keyword)}</span>
                    )}
                    {action && <AlertAction>{action}</AlertAction>}
                </AlertTitle>
            )}
            {(description || children) && (
                <AlertDescription>
                    {description && t(description)}
                    {children}
                </AlertDescription>
            )}
        </Alert>
    );
}

export type { NkrMessageProps, NkrMessageVariant };
export { NkrMessage };
