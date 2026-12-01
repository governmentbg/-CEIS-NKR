import type {
    PublicationFormPrintRow,
    PublicationFormPrintSection,
} from "@/building-blocks/publication-forms-shared";

export interface CorrigendumNoticePublicationReference {
    readonly publishedAt: Date;
    readonly stateGazetteIssueNumber: string | null;
    readonly stateGazetteIssueDate: Date | null;
}

export interface CorrigendumNoticeChangeRow {
    readonly number: string;
    readonly reference: string;
    readonly oldValue: string;
    readonly newValue: string;
    readonly spansValueColumns: boolean;
}

export interface CorrigendumNoticeDocumentationChangeRow {
    readonly documentSectionReference: string;
    readonly oldText: string;
    readonly newText: string;
}

export interface ProcedureCorrigendumNoticeViewModel {
    readonly concedentSections: readonly PublicationFormPrintSection[];
    readonly concessionName: readonly PublicationFormPrintSection[];
    readonly concessionSubjectAndObject: readonly PublicationFormPrintSection[];
    readonly concessionEstimatedValue: readonly PublicationFormPrintSection[];
    readonly procedureTypeLabel: string | null;
    readonly openingNotice: CorrigendumNoticePublicationReference | null;
    readonly previousCorrigenda: readonly CorrigendumNoticePublicationReference[];
    readonly registryFileNumber: string | null;
    readonly noticeChanges: readonly CorrigendumNoticeChangeRow[];
    readonly documentationChanges:
        | readonly CorrigendumNoticeDocumentationChangeRow[]
        | null;
    readonly reviewBodyRows: readonly PublicationFormPrintRow[];
    readonly reviewInformationOfficeRows: readonly PublicationFormPrintRow[];
}

export const procedureCorrigendumNoticeText = {
    title: "ОБЯВЛЕНИЕ ЗА ПОПРАВКА",
    subtitle:
        "по чл. 50, ал. 1, т. 2 от Закона за концесиите за концесии под европейския праг",
    sections: {
        concedent: "Раздел I. Административна информация за концедента",
        concession: "Раздел II. Информация за концесията",
        procedure:
            "Раздел III. Информация за процедурата за определяне на концесионер",
        noticeChanges: "Раздел IV. Промени в публикуваното обявление",
        documentationChanges:
            "Раздел V. Промени в публикуваната документация за концесията",
        review: "Раздел VI. Информация относно обжалване",
    },
    concession: {
        name: "2.1. Наименование на концесията:",
        subjectAndObject: "2.2. Предмет и обект на концесията:",
        estimatedValue: "2.3. Прогнозна стойност на концесията:",
    },
    procedure: {
        procedureType: "3.1. Вид на процедурата:",
        openingNotice: "3.2. Обявление за откриване на процедурата:",
        previousCorrigenda: "3.3. Предходни обявления за поправка:",
        registryFile:
            "3.4. Данни за партидата на процедурата в Националния концесионен регистър:",
        none: "Няма",
    },
    changesColumns: {
        rowNumber: "№ по ред",
        reference: "№ на раздел, точка от раздел",
        oldValue: "Вместо",
        newValue: "Да се чете",
    },
    documentationChangesColumns: {
        rowNumber: "№ по ред",
        documentSectionReference:
            "№ на раздел, точка от раздел, страница на документацията",
        oldText: "Вместо",
        newText: "Да се чете",
    },
    review: {
        body: "6.1. Наименование и адрес на органа, който отговаря за производството по обжалване:",
        bodyName: "Комисия за защита на конкуренцията",
        office: "6.2. Информация за службата, от която може да бъде получена информация относно сроковете за подаване на жалби:",
        deadline: "6.3. Срок за подаване на жалби:",
        deadlineText:
            "Жалба се подава в 10 дневен срок от датата на публикуване на това обявление за поправка в Националния концесионен регистър.",
    },
} as const;

export const procedureCorrigendumNoticeFileName = "Обявление за поправка.pdf";

export const procedureCorrigendumConsolidatedFileName =
    "Консолидирана версия на обявление за поправка.pdf";

export function formatPublicationReference(
    reference: CorrigendumNoticePublicationReference,
    formatDate: (value: Date) => string,
): string {
    const registry = `публикувано в Националния концесионен регистър на ${formatDate(reference.publishedAt)}`;
    const gazette = formatStateGazetteIssue(reference, formatDate);

    return gazette === null ? registry : `${registry}; ${gazette}`;
}

function formatStateGazetteIssue(
    reference: CorrigendumNoticePublicationReference,
    formatDate: (value: Date) => string,
): string | null {
    const { stateGazetteIssueNumber, stateGazetteIssueDate } = reference;

    if (stateGazetteIssueNumber !== null && stateGazetteIssueDate !== null) {
        return `Държавен вестник, бр. ${stateGazetteIssueNumber} от ${formatDate(stateGazetteIssueDate)}`;
    }

    if (stateGazetteIssueNumber !== null) {
        return `Държавен вестник, бр. ${stateGazetteIssueNumber}`;
    }

    return null;
}
