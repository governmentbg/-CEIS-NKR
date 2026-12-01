"use client";

import { IconPencilPlus } from "@tabler/icons-react";
import Link from "next/link";

import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { Badge } from "@/components/ui/badge";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";

export function AmendmentDraftBadge({
    href,
    tooltipKeyword,
}: {
    readonly href: string;
    readonly tooltipKeyword: Keyword;
}) {
    const t = useTranslator();

    return (
        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger
                    render={
                        <Badge render={<Link href={href} />} variant="muted">
                            <IconPencilPlus />
                            {t(str.amendmentDraft.label)}
                        </Badge>
                    }
                />
                <TooltipContent>{t(tooltipKeyword)}</TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
}
