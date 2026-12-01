"use client";

import { IconHistory } from "@tabler/icons-react";
import { useState } from "react";

import { formatDate } from "@/building-blocks/application/format";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { NameHistoryTimelineEntry } from "@/building-blocks/domain/name-history";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { NkrDialog } from "./nkr-dialog";

type NkrNameHistoryDialogProps = {
    readonly titleKeyword: Keyword;
    readonly entries: readonly NameHistoryTimelineEntry[];
};

// Renders nothing when the name was never changed: `entries` always includes
// the current name, so a single entry means there is no past name to show.
function NkrNameHistoryDialog({
    titleKeyword,
    entries,
}: NkrNameHistoryDialogProps) {
    const t = useTranslator();
    const [open, setOpen] = useState(false);

    if (entries.length <= 1) {
        return null;
    }

    return (
        <>
            <TooltipProvider>
                <Tooltip>
                    <TooltipTrigger
                        render={
                            <Button
                                aria-label={t(str.core.nameHistory.viewHistory)}
                                className="border-transparent"
                                color="blue"
                                emphasis="tertiary"
                                onClick={() => setOpen(true)}
                                size="icon-xs"
                                type="button"
                            />
                        }
                    >
                        <IconHistory />
                    </TooltipTrigger>
                    <TooltipContent>
                        {t(str.core.nameHistory.viewHistory)}
                    </TooltipContent>
                </Tooltip>
            </TooltipProvider>
            <NkrDialog
                cancel={{ show: false }}
                className="sm:max-w-md"
                confirm={{ show: false }}
                onOpenChangeAction={setOpen}
                open={open}
                title={titleKeyword}
            >
                <ul className="grid gap-3">
                    {entries.map((entry) => (
                        <li
                            className="grid gap-1 border-b border-slate-200 pb-3 last:border-b-0"
                            key={`${entry.name}-${entry.fromDate.toISOString()}`}
                        >
                            {entry.toDate === null && (
                                <Badge variant="success">
                                    {t(str.core.nameHistory.current)}
                                </Badge>
                            )}
                            <span className="text-sm font-bold">
                                {entry.name}
                            </span>
                            <span className="text-xs text-muted-foreground">
                                {entry.toDate === null
                                    ? `${t(str.core.nameHistory.since)}: ${formatDate(entry.fromDate)}`
                                    : `${formatDate(entry.fromDate)} – ${formatDate(entry.toDate)}`}
                            </span>
                        </li>
                    ))}
                </ul>
            </NkrDialog>
        </>
    );
}

export type { NkrNameHistoryDialogProps };
export { NkrNameHistoryDialog };
