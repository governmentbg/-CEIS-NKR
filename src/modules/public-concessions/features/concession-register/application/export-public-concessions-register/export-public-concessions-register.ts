import "server-only";

import {
    formatDate,
    registryTimeZone,
} from "@/building-blocks/application/format";
import {
    getRequestLocale,
    getTranslator,
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import { parseListQueryParams } from "@/building-blocks/application/validation";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    createCsvFile,
    createXlsxWorkbook,
} from "@/building-blocks/infrastructure/spreadsheet";
import {
    concessionKindKeywords,
    concessionSubjectKeywords,
    publicConcessionStatusKeywords,
} from "../../components/public-concession-labels";
import { objectLocationText } from "../../components/public-concession-object-location";
import {
    parsePublicConcessionFilters,
    publicConcessionPageSize,
    publicConcessionSearchParam,
    publicConcessionSortableColumns,
} from "../../components/public-concession-register-filters";
import {
    publicConcessionExportRowLimit,
    toConcessionKind,
} from "../../domain/public-concession-register-query";
import type { PublicConcessionRegisterItem } from "../../infrastructure/models/public-concession-register-read-models";
import { publicConcessionRegisterReadOnlyRepository } from "../../infrastructure/public-concession-register-read-only-repository";

export type PublicConcessionsRegisterExport = {
    readonly fileName: string;
    readonly content: Buffer;
    /** True when the row cap trimmed the result, so the caller can say so. */
    readonly isTruncated: boolean;
};

type ExportRow = ReadonlyArray<string | null>;

const columnWidths = [
    16, 14, 16, 16, 16, 30, 16, 20, 24, 24, 20, 24, 16, 16, 16,
];

async function loadExportEntries(
    searchParams: Readonly<Record<string, string | undefined>>,
): Promise<{
    readonly t: Translator;
    readonly locale: CultureType;
    readonly entries: readonly PublicConcessionRegisterItem[];
    readonly isTruncated: boolean;
}> {
    const query = parseListQueryParams({
        searchParams,
        sortableColumns: publicConcessionSortableColumns,
        pageSize: publicConcessionPageSize,
        searchParam: publicConcessionSearchParam,
    });
    const criteria = parsePublicConcessionFilters(searchParams);

    const [t, locale, rows] = await Promise.all([
        getTranslator(),
        getRequestLocale(),
        publicConcessionRegisterReadOnlyRepository.findAllForExport(
            { ...query, ...criteria },
            publicConcessionExportRowLimit + 1,
        ),
    ]);

    // One extra row is requested beyond the cap purely as a sentinel: its
    // presence is what proves rows were cut, since a result length equal to
    // the cap is also what an unfiltered result of exactly that size looks
    // like.
    const isTruncated = rows.length > publicConcessionExportRowLimit;

    return {
        t,
        locale,
        entries: isTruncated
            ? rows.slice(0, publicConcessionExportRowLimit)
            : rows,
        isTruncated,
    };
}

// Written as the first data row so the warning survives regardless of how the
// file reaches the user: the export route is a plain anchor download, not a
// fetch response the client inspects for the X-Export-Truncated header.
function buildTruncationNoticeRow(t: Translator): ExportRow {
    return [
        t(str.concessions.publicRegister.export.truncatedNotice, {
            limit: publicConcessionExportRowLimit,
        }),
    ];
}

function buildExportRows(
    entries: readonly PublicConcessionRegisterItem[],
    locale: CultureType,
    t: Translator,
    isTruncated: boolean,
): readonly ExportRow[] {
    const rows = entries.map((item) => buildRow(item, locale, t));

    return isTruncated ? [buildTruncationNoticeRow(t), ...rows] : rows;
}

function buildHeaders(t: Translator): string[] {
    return [
        t(str.concessions.publicRegister.filters.publicationNumber),
        t(str.concessions.publicRegister.export.openedDateColumn),
        t(str.concessions.publicRegister.card.relatedProcedure),
        t(str.concessions.publicRegister.card.registryFileStatus),
        t(str.concessions.publicRegister.card.europeanThreshold),
        t(str.concessions.publicRegister.card.concessionName),
        t(str.concessions.publicRegister.card.concessionKind),
        t(str.concessions.publicRegister.card.concessionSubject),
        t(str.concessions.publicRegister.card.concedent),
        t(str.concessions.publicRegister.card.jointConcedent),
        t(str.concessions.publicRegister.card.concessionaire),
        t(str.concessions.publicRegister.card.location),
        t(str.concessions.publicRegister.export.contractSignedDateColumn),
        t(str.concessions.publicRegister.export.contractStartsDateColumn),
        t(str.concessions.publicRegister.export.terminatedDateColumn),
    ];
}

function buildRow(
    item: PublicConcessionRegisterItem,
    locale: CultureType,
    t: Translator,
): ExportRow {
    const concessionKind = item.concedentType
        ? toConcessionKind(item.concedentType, item.isJointConcession)
        : null;

    return [
        item.publicationNumber,
        item.openedAt
            ? formatDate(item.openedAt)
            : t(str.common.migratedRecord.noData),
        item.procedure?.publicationNumber ?? null,
        t(publicConcessionStatusKeywords[item.status]),
        euThresholdText(item.isAboveEuropeanThreshold, t),
        item.concessionName,
        concessionKind ? t(concessionKindKeywords[concessionKind]) : null,
        t(concessionSubjectKeywords[item.concessionSubjectType]),
        item.concedentName,
        item.jointConcedentNames.join(", ") || null,
        item.concessionaireName,
        objectLocationText(item.placesOfPerformance, locale),
        item.contractSignedOn ? formatDate(item.contractSignedOn) : null,
        item.contractStartsOn ? formatDate(item.contractStartsOn) : null,
        item.terminatedOn ? formatDate(item.terminatedOn) : null,
    ];
}

function euThresholdText(
    isAboveEuropeanThreshold: boolean | null,
    t: Translator,
): string | null {
    if (isAboveEuropeanThreshold === null) {
        return null;
    }

    return t(
        isAboveEuropeanThreshold
            ? str.concessions.publicRegister.euThreshold.above
            : str.concessions.publicRegister.euThreshold.below,
    );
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
export async function exportPublicConcessionsRegisterToExcel(
    searchParams: Readonly<Record<string, string | undefined>>,
): Promise<PublicConcessionsRegisterExport> {
    const { t, locale, entries, isTruncated } =
        await loadExportEntries(searchParams);
    const headers = buildHeaders(t);

    const content = await createXlsxWorkbook({
        name: t(str.concessions.publicRegister.export.sheetName),
        columns: headers.map((header, index) => ({
            header,
            width: columnWidths[index],
        })),
        rows: buildExportRows(entries, locale, t, isTruncated),
    });

    return {
        fileName: buildFileName(
            t(str.concessions.publicRegister.export.fileName),
            "xlsx",
        ),
        content,
        isTruncated,
    };
}

/** Same rows as {@link exportPublicConcessionsRegisterToExcel}, as a CSV file. */
export async function exportPublicConcessionsRegisterToCsv(
    searchParams: Readonly<Record<string, string | undefined>>,
): Promise<PublicConcessionsRegisterExport> {
    const { t, locale, entries, isTruncated } =
        await loadExportEntries(searchParams);

    const content = createCsvFile({
        columns: buildHeaders(t),
        rows: buildExportRows(entries, locale, t, isTruncated),
    });

    return {
        fileName: buildFileName(
            t(str.concessions.publicRegister.export.fileName),
            "csv",
        ),
        content,
        isTruncated,
    };
}
