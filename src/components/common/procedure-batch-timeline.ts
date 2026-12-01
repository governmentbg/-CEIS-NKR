import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-keywords";
import type { ProcedureStatusBadgeStatus } from "./procedure-status-badge-config";

export const ProcedureBatchTimelineKind = {
    Original: "original",
    Repeat: "repeat",
} as const;

export type ProcedureBatchTimelineKind =
    (typeof ProcedureBatchTimelineKind)[keyof typeof ProcedureBatchTimelineKind];

type ProcedureBatchTimelineProcedure = {
    readonly id: string;
    readonly repeatOfProcedureId: string | null;
};

export type ProcedureBatchTimelineEntry = ProcedureBatchTimelineProcedure & {
    readonly status: ProcedureStatusBadgeStatus;
    /** Null on the public views, where creation is not public information. */
    readonly createdAt: Date | null;
    readonly publishedAt: Date | null;
    readonly href: string;
};

export type ProcedureBatchTimelinePosition = {
    readonly kind: ProcedureBatchTimelineKind;
    readonly ordinal: number;
    readonly total: number;
};

export const procedureBatchTimelineKindKeywords: Record<
    ProcedureBatchTimelineKind,
    Keyword
> = {
    [ProcedureBatchTimelineKind.Original]:
        str.procedures.batch.timeline.original,
    [ProcedureBatchTimelineKind.Repeat]: str.procedures.batch.timeline.repeat,
};

export const procedureBatchTimelineBadgeKeywords: Record<
    ProcedureBatchTimelineKind,
    Keyword
> = {
    [ProcedureBatchTimelineKind.Original]:
        str.procedures.batch.timeline.originalBadge,
    [ProcedureBatchTimelineKind.Repeat]:
        str.procedures.batch.timeline.repeatBadge,
};

export function procedureBatchTimelineKind(
    procedure: ProcedureBatchTimelineProcedure,
): ProcedureBatchTimelineKind {
    return procedure.repeatOfProcedureId === null
        ? ProcedureBatchTimelineKind.Original
        : ProcedureBatchTimelineKind.Repeat;
}

export function resolveProcedureBatchTimelinePosition(
    procedures: readonly ProcedureBatchTimelineProcedure[],
    procedureId: string,
): ProcedureBatchTimelinePosition | null {
    if (procedures.length < 2) {
        return null;
    }

    const index = procedures.findIndex(
        (procedure) => procedure.id === procedureId,
    );
    if (index === -1) {
        return null;
    }

    return {
        kind: procedureBatchTimelineKind(procedures[index]),
        ordinal: index + 1,
        total: procedures.length,
    };
}
