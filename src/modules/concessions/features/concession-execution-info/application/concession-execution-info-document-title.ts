import {
    type Keyword,
    str,
    type TranslationValues,
} from "@/building-blocks/application/localization";

export interface ConcessionExecutionInfoDocumentTitle {
    readonly titleKeyword: Keyword;
    readonly titleValues: TranslationValues;
    readonly fileNameKeyword: Keyword;
    readonly fileNameValues: TranslationValues;
}

// The PDF leaves the register on its own — downloaded from the public page —
// so its title names the concession as well as the year. The file keeps the
// year alone: a concession name can run to a thousand characters. Every export
// path takes both from here so the stored document and the preview agree.
export function concessionExecutionInfoDocumentTitle({
    reportingYear,
    concessionName,
}: {
    readonly reportingYear: number;
    readonly concessionName: string;
}): ConcessionExecutionInfoDocumentTitle {
    const year = String(reportingYear);

    return {
        titleKeyword: str.concessions.executionInfo.documentTitle,
        titleValues: { year, concessionName },
        fileNameKeyword: str.concessions.executionInfo.formTitle,
        fileNameValues: { year },
    };
}
