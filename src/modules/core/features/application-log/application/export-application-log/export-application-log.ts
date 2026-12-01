import "server-only";

import {
    formatDateTimeWithSeconds,
    registryTimeZone,
} from "@/building-blocks/application/format";
import { getTranslator, str } from "@/building-blocks/application/localization";
import { createXlsxWorkbook } from "@/building-blocks/infrastructure/spreadsheet";
import { applicationLogExportRowLimit } from "../../domain/application-log-search";
import { applicationLogReadOnlyRepository } from "../../infrastructure/application-log-read-only-repository";
import {
    formatApplicationLogContext,
    translateModuleType,
    translateOperationType,
} from "../application-log-labels";
import { parseApplicationLogQuery } from "../parse-application-log-query";

export type ApplicationLogExport = {
    readonly fileName: string;
    readonly content: Buffer;
    /** True when the row cap trimmed the result, so the caller can say so. */
    readonly isTruncated: boolean;
};

const columnWidths = [26, 30, 28, 18, 60, 22, 18];

/**
 * Renders the log rows matching the screen's current filters as a spreadsheet.
 * The filters arrive as the same URL parameters the screen itself reads, so the
 * export always mirrors exactly what the user is looking at.
 */
export async function exportApplicationLog(
    searchParams: Readonly<Record<string, string | undefined>>,
): Promise<ApplicationLogExport> {
    const query = parseApplicationLogQuery(searchParams);

    const [t, entries] = await Promise.all([
        getTranslator(),
        applicationLogReadOnlyRepository.findAllForExport(
            query,
            applicationLogExportRowLimit,
        ),
    ]);

    const headers = [
        t(str.core.applicationLog.table.name),
        t(str.core.applicationLog.table.email),
        t(str.core.applicationLog.table.action),
        t(str.core.applicationLog.table.module),
        t(str.core.applicationLog.table.context),
        t(str.core.applicationLog.table.createdAt),
        t(str.core.applicationLog.table.ipAddress),
    ];

    const content = await createXlsxWorkbook({
        name: t(str.core.applicationLog.exportSheetName),
        columns: headers.map((header, index) => ({
            header,
            width: columnWidths[index],
        })),
        rows: entries.map((entry) => [
            entry.createdByUserName,
            entry.createdByUserEmail,
            translateOperationType(entry.operationType, t),
            translateModuleType(entry.moduleType, t),
            formatApplicationLogContext(entry.context),
            formatDateTimeWithSeconds(entry.createdAt),
            entry.ipAddress,
        ]),
    });

    return {
        fileName: buildFileName(t(str.core.applicationLog.exportFileName)),
        content,
        isTruncated: entries.length === applicationLogExportRowLimit,
    };
}

// Stamped in registry time so the file name matches the timestamps inside it.
function buildFileName(baseName: string): string {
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

    return `${baseName}-${stamp}.xlsx`;
}
