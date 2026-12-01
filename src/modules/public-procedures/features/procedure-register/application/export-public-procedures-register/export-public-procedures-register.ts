import "server-only";

import {
    formatDate,
    registryTimeZone,
} from "@/building-blocks/application/format";
import {
    getTranslator,
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import { parseListQueryParams } from "@/building-blocks/application/validation";
import {
    createCsvFile,
    createXlsxWorkbook,
} from "@/building-blocks/infrastructure/spreadsheet";
import { statusKeywords } from "@/components/common/concession-status-badge-config";
import {
    procedureBatchTimelineKindKeywords,
    resolveProcedureBatchTimelinePosition,
} from "@/components/common/procedure-batch-timeline";
import {
    concessionKindKeywords,
    concessionSubjectKeywords,
    procedureTypeKeywords,
    publicProcedureStatusKeywords,
} from "../../components/public-procedure-labels";
import {
    parsePublicProcedureFilters,
    publicProcedurePageSize,
    publicProcedureSearchParam,
    publicProcedureSortableColumns,
} from "../../components/public-procedure-register-filters";
import {
    publicProcedureExportRowLimit,
    toConcessionKind,
} from "../../domain/public-procedure-register-query";
import type { PublicProcedureRegisterItem } from "../../infrastructure/models/public-procedure-register-read-models";
import { publicProcedureRegisterReadOnlyRepository } from "../../infrastructure/public-procedure-register-read-only-repository";

export type PublicProceduresRegisterExport = {
    readonly fileName: string;
    readonly content: Buffer;
    /** True when the row cap trimmed the result, so the caller can say so. */
    readonly isTruncated: boolean;
};

type ExportRow = ReadonlyArray<string | null>;

const columnWidths = [16, 14, 18, 20, 16, 30, 16, 20, 20, 20, 24, 24, 16, 22];

async function loadExportEntries(
    searchParams: Readonly<Record<string, string | undefined>>,
): Promise<{
    readonly t: Translator;
    readonly entries: readonly PublicProcedureRegisterItem[];
    readonly isTruncated: boolean;
}> {
    const query = parseListQueryParams({
        searchParams,
        sortableColumns: publicProcedureSortableColumns,
        pageSize: publicProcedurePageSize,
        searchParam: publicProcedureSearchParam,
    });
    const criteria = parsePublicProcedureFilters(searchParams);

    const [t, rows] = await Promise.all([
        getTranslator(),
        publicProcedureRegisterReadOnlyRepository.findAllForExport(
            { ...query, ...criteria },
            publicProcedureExportRowLimit + 1,
        ),
    ]);

    // One extra row is requested beyond the cap purely as a sentinel: its
    // presence is what proves rows were cut, since a result length equal to
    // the cap is also what an unfiltered result of exactly that size looks
    // like.
    const isTruncated = rows.length > publicProcedureExportRowLimit;

    return {
        t,
        entries: isTruncated
            ? rows.slice(0, publicProcedureExportRowLimit)
            : rows,
        isTruncated,
    };
}

// Written as the first data row so the warning survives regardless of how the
// file reaches the user: the export route is a plain anchor download, not a
// fetch response the client inspects for the X-Export-Truncated header.
function buildTruncationNoticeRow(t: Translator): ExportRow {
    return [
        t(str.procedures.publicRegister.export.truncatedNotice, {
            limit: publicProcedureExportRowLimit,
        }),
    ];
}

function buildExportRows(
    entries: readonly PublicProcedureRegisterItem[],
    t: Translator,
    isTruncated: boolean,
): readonly ExportRow[] {
    const rows = entries.map((item) => buildRow(item, t));

    return isTruncated ? [buildTruncationNoticeRow(t), ...rows] : rows;
}

function buildHeaders(t: Translator): string[] {
    return [
        t(str.procedures.publicRegister.filters.publicationNumber),
        t(str.procedures.publicRegister.export.openedDateColumn),
        t(str.procedures.publicRegister.card.relatedConcession),
        t(str.procedures.publicRegister.card.registryFileStatus),
        t(str.procedures.publicRegister.card.europeanThreshold),
        t(str.procedures.publicRegister.card.concessionName),
        t(str.procedures.publicRegister.card.concessionKind),
        t(str.procedures.publicRegister.card.procedure),
        t(str.procedures.publicRegister.card.procedureType),
        t(str.procedures.publicRegister.card.concessionSubject),
        t(str.procedures.publicRegister.card.concedent),
        t(str.procedures.publicRegister.card.jointConcedent),
        t(str.procedures.publicRegister.export.terminatedDateColumn),
        t(str.procedures.publicRegister.export.batchOrdinalColumn),
    ];
}

function buildRow(item: PublicProcedureRegisterItem, t: Translator): ExportRow {
    const concessionKind = item.concedentType
        ? toConcessionKind(item.concedentType, item.isJointConcession)
        : null;

    return [
        item.publicationNumber,
        item.noticePublishedAt
            ? formatDate(item.noticePublishedAt)
            : t(str.common.migratedRecord.noData),
        item.concession?.publicationNumber ?? null,
        item.concession ? t(statusKeywords[item.concession.status]) : null,
        t(
            item.isAboveEuropeanThreshold
                ? str.procedures.myProcedures.euThreshold.above
                : str.procedures.myProcedures.euThreshold.below,
        ),
        item.concessionName,
        concessionKind ? t(concessionKindKeywords[concessionKind]) : null,
        t(publicProcedureStatusKeywords[item.status]),
        item.procedureType
            ? t(procedureTypeKeywords[item.procedureType])
            : null,
        item.concessionSubjectType
            ? t(concessionSubjectKeywords[item.concessionSubjectType])
            : null,
        item.concedentName,
        item.jointConcedentNames.join(", ") || null,
        item.terminatedAt ? formatDate(item.terminatedAt) : null,
        buildBatchOrdinal(item, t),
    ];
}

function buildBatchOrdinal(
    item: PublicProcedureRegisterItem,
    t: Translator,
): string | null {
    const position = resolveProcedureBatchTimelinePosition(
        item.batchProcedures,
        item.id,
    );

    return position
        ? `${t(procedureBatchTimelineKindKeywords[position.kind])} ${position.ordinal}/${position.total}`
        : null;
}

// Stamped in registry time so the file name matches the dates inside it.
function buildFileName(baseName: string, extension: string): string {
    const stamp = new Intl.DateTimeFormat("sv-SE", {
        timeZone: registryTimeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
    })
        .format(new Date())
        .replaceAll(/[^\d]/g, "");

    return `${baseName}-${stamp}.${extension}`;
}

/**
 * Renders the register rows matching the screen's current filters and sort as
 * an Excel workbook. The filters and sort arrive as the same URL parameters
 * the screen itself reads, so the export always mirrors exactly what the user
 * is looking at.
 */
export async function exportPublicProceduresRegisterToExcel(
    searchParams: Readonly<Record<string, string | undefined>>,
): Promise<PublicProceduresRegisterExport> {
    const { t, entries, isTruncated } = await loadExportEntries(searchParams);
    const headers = buildHeaders(t);

    const content = await createXlsxWorkbook({
        name: t(str.procedures.publicRegister.export.sheetName),
        columns: headers.map((header, index) => ({
            header,
            width: columnWidths[index],
        })),
        rows: buildExportRows(entries, t, isTruncated),
    });

    return {
        fileName: buildFileName(
            t(str.procedures.publicRegister.export.fileName),
            "xlsx",
        ),
        content,
        isTruncated,
    };
}

/** Same rows as {@link exportPublicProceduresRegisterToExcel}, as a CSV file. */
export async function exportPublicProceduresRegisterToCsv(
    searchParams: Readonly<Record<string, string | undefined>>,
): Promise<PublicProceduresRegisterExport> {
    const { t, entries, isTruncated } = await loadExportEntries(searchParams);

    const content = createCsvFile({
        columns: buildHeaders(t),
        rows: buildExportRows(entries, t, isTruncated),
    });

    return {
        fileName: buildFileName(
            t(str.procedures.publicRegister.export.fileName),
            "csv",
        ),
        content,
        isTruncated,
    };
}
