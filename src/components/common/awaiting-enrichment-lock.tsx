"use client";

import { createContext, useContext } from "react";

import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";

type AwaitingEnrichmentLock = {
    readonly isLocked: boolean;
    readonly messageKeyword: Keyword;
};

const AwaitingEnrichmentLockContext = createContext<AwaitingEnrichmentLock>({
    isLocked: false,
    messageKeyword: str.common.migratedRecord.enrichment.actionLocked,
});

export function AwaitingEnrichmentLockProvider({
    children,
    isLocked,
    messageKeyword = str.common.migratedRecord.enrichment.actionLocked,
}: {
    readonly children: React.ReactNode;
    readonly isLocked: boolean;
    readonly messageKeyword?: Keyword;
}) {
    return (
        <AwaitingEnrichmentLockContext.Provider
            value={{ isLocked, messageKeyword }}
        >
            {children}
        </AwaitingEnrichmentLockContext.Provider>
    );
}

export function useAwaitingEnrichmentLock(): boolean {
    return useContext(AwaitingEnrichmentLockContext).isLocked;
}

// A disabled control emits no pointer events, so the tooltip sits on a
// focusable wrapper: the reason stays reachable by pointer and keyboard alike.
export function AwaitingEnrichmentLockTooltip({
    children,
    className = "inline-flex",
    isLocked,
    messageKeyword,
}: {
    readonly children: React.ReactNode;
    readonly className?: string;
    readonly isLocked: boolean;
    readonly messageKeyword?: Keyword;
}) {
    const t = useTranslator();
    const lock = useContext(AwaitingEnrichmentLockContext);

    if (!isLocked) {
        return children;
    }

    return (
        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger
                    className={className}
                    render={<span />}
                    tabIndex={0}
                >
                    {children}
                </TooltipTrigger>
                <TooltipContent>
                    {t(messageKeyword ?? lock.messageKeyword)}
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
}
