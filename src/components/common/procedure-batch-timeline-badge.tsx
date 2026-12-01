"use client";

import Link from "next/link";

import { formatDate } from "@/building-blocks/application/format";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { cn } from "@/components/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
    Popover,
    PopoverContent,
    PopoverTitle,
    PopoverTrigger,
} from "@/components/ui/popover";
import {
    type ProcedureBatchTimelineEntry,
    procedureBatchTimelineBadgeKeywords,
    procedureBatchTimelineKind,
    procedureBatchTimelineKindKeywords,
    resolveProcedureBatchTimelinePosition,
} from "./procedure-batch-timeline";
import {
    statusBadgeVariants,
    statusKeywords,
} from "./procedure-status-badge-config";

const labels = str.procedures.batch.timeline;

function TimelineDate({
    label,
    value,
}: {
    readonly label: string;
    readonly value: string;
}) {
    return (
        <div className="flex gap-1">
            <dt>{label}</dt>
            <dd>{value}</dd>
        </div>
    );
}

function TimelineRow({
    entry,
    ordinal,
    isCurrent,
}: {
    readonly entry: ProcedureBatchTimelineEntry;
    readonly ordinal: number;
    readonly isCurrent: boolean;
}) {
    const t = useTranslator();
    const title = `${ordinal}. ${t(procedureBatchTimelineKindKeywords[procedureBatchTimelineKind(entry)])}`;
    const publishedAt =
        entry.publishedAt === null
            ? t(labels.notPublished)
            : formatDate(entry.publishedAt);

    return (
        <li
            aria-current={isCurrent ? "true" : undefined}
            className={cn(
                "grid gap-1 rounded-md p-2",
                isCurrent && "bg-blue-50",
            )}
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                {isCurrent ? (
                    <span className="font-bold">{title}</span>
                ) : (
                    <Link
                        className="font-medium text-blue-900 hover:underline"
                        href={entry.href}
                    >
                        {title}
                    </Link>
                )}
                <Badge variant={statusBadgeVariants[entry.status]}>
                    {t(statusKeywords[entry.status])}
                </Badge>
            </div>
            <dl className="grid gap-0.5 text-muted-foreground">
                {entry.createdAt === null ? null : (
                    <TimelineDate
                        label={t(labels.createdAt)}
                        value={formatDate(entry.createdAt)}
                    />
                )}
                <TimelineDate
                    label={t(labels.publishedAt)}
                    value={publishedAt}
                />
            </dl>
        </li>
    );
}

export function ProcedureBatchTimelineBadge({
    currentProcedureId,
    entries,
}: {
    readonly currentProcedureId: string;
    /** Every procedure of the registry file the view counts, in creation order. */
    readonly entries: readonly ProcedureBatchTimelineEntry[];
}) {
    const t = useTranslator();
    const position = resolveProcedureBatchTimelinePosition(
        entries,
        currentProcedureId,
    );

    if (position === null) {
        return null;
    }

    const label = t(procedureBatchTimelineBadgeKeywords[position.kind], {
        ordinal: position.ordinal,
        total: position.total,
    });

    return (
        <Popover>
            <PopoverTrigger
                aria-label={t(labels.triggerLabel, { label })}
                render={
                    <Badge
                        className="cursor-pointer hover:bg-muted"
                        render={<button type="button" />}
                        variant="muted"
                    />
                }
            >
                {label}
            </PopoverTrigger>
            <PopoverContent align="start" className="w-80 gap-2">
                <PopoverTitle>{t(labels.title)}</PopoverTitle>
                <ol className="grid gap-1">
                    {entries.map((entry, index) => (
                        <TimelineRow
                            entry={entry}
                            isCurrent={entry.id === currentProcedureId}
                            key={entry.id}
                            ordinal={index + 1}
                        />
                    ))}
                </ol>
            </PopoverContent>
        </Popover>
    );
}

// Informational only, for the map popup: it renders into a standalone React
// root without a localization provider, so the label arrives translated.
export function ProcedureBatchTimelineStaticBadge({
    label,
}: {
    readonly label: string;
}) {
    return <Badge variant="muted">{label}</Badge>;
}
