import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { NewProcedureOpeningNoticeType } from "../domain/new-procedure-opening-notice-type";
import { RepeatProcedureConditionType } from "../domain/repeat-procedure-condition-type";
import { TerminationDecisionDocumentType } from "../domain/termination-decision-document-type";
import { TerminationDecisionType } from "../domain/termination-decision-type";
import type { TerminationLegalBasis } from "../domain/termination-legal-basis";

export interface TerminationApprovalActView {
    readonly authority: string;
    readonly number: string;
    readonly date: Date;
}

export interface TerminationOpeningDecisionView {
    readonly kind: "openingDecision" | "repeatTerminationDecision";
    readonly decisionNumber: string;
    readonly decisionDate: Date;
}

export interface TerminationPublishedNoticeView {
    readonly publicationNumber: string | null;
    readonly publishedAt: Date;
}

export interface TerminationContractEntryConditionView {
    readonly condition: string;
    readonly term: string;
}

export interface TerminationChangeView {
    readonly sectionReference: string;
    readonly oldText: string;
    readonly newText: string;
}

export interface TerminationDecisionDocumentViewModel {
    readonly concedentName: string;
    readonly concessionName: string;
    readonly terminationDecisionType: TerminationDecisionType | null;
    readonly terminationLegalBasis: TerminationLegalBasis | null;
    readonly additionalLegalBasis: string | null;
    readonly approvalAct: TerminationApprovalActView | null;
    readonly factualCircumstances: string | null;
    readonly motives: string | null;
    readonly additionalDispositiveItems: readonly string[];
    readonly openingDecision: TerminationOpeningDecisionView | null;
    readonly openingNotice: TerminationPublishedNoticeView | null;
    readonly correctionNotices: readonly TerminationPublishedNoticeView[];
    readonly newProcedureConcessionName: string | null;
    readonly newProcedureOpeningNoticeType: NewProcedureOpeningNoticeType | null;
    readonly hasContractEntryConditions: boolean;
    readonly contractEntryConditions: readonly TerminationContractEntryConditionView[];
    readonly repeatProcedureConditionType: RepeatProcedureConditionType | null;
    readonly openingNoticeChanges: readonly TerminationChangeView[];
    readonly documentationChanges: readonly TerminationChangeView[];
    readonly signatoryName: string | null;
}

export const terminationDecisionDocumentText = {
    numberAndDatePlaceholder: "№ ….….. от ……….",
    legalBasisIntro: "На основание",
    additionalLegalBasisIntro: "както и във връзка с:",
    newProcedureOpeningNoticeApprovalIntro:
        "Одобрявам обявление за откриване на процедурата за определяне на концесионер във формата на:",
    newProcedureDocumentationApproval:
        "Одобрявам документация за концесията по чл. 78 от Закона за концесиите.",
    contractEntryConditionsIntro:
        "Определям условия за влизането в сила на концесионния договор в съответствие с чл. 125, ал. 2 от Закона за концесиите:",
    repeatProcedureOrder:
        "Нареждам да се проведе повторна процедура за определяне на концесионер.",
    repeatProcedureConditionIntro: "Определям:",
    approvedChangesIntro:
        "Одобрявам следните промени в публикуваните по партидата на концесията в Националния концесионен регистър обявление за откриване на процедурата и документация за концесията:",
    openingNoticeChangesTitle:
        "Променени в публикуваното обявление за откриване на процедурата за определяне на концесионер:",
    documentationChangesTitle: "Променени в публикуваната документация:",
    changesColumns: {
        rowNumber: "№ по ред",
        noticeSectionReference: "№ на раздел, точка от раздел на обявлението",
        documentSectionReference:
            "№ на раздел, точка от раздел, страница на документацията",
        oldText: "Вместо",
        newText: "Да се чете",
    },
    motivesIntro: "Мотиви за решението:",
    notification:
        "Заинтересованите кандидати и участници да бъдат уведомени за това решение по реда и при условията на чл. 119, ал. 1 от Закона за концесиите.",
    appeal: "Решението подлежи на обжалване пред Комисията за защита на конкуренцията в 10-дневен срок от уведомяването на заинтересованите кандидати и участници за решението",
    appealNewProcedureAppend:
        "и 10-дневен срок от публикуване на обявлението за провеждане на нова процедура в НКР – от заинтересованите лица.",
    appealRepeatProcedureAppend:
        "и 10-дневен срок от публикуване на обявлението за провеждане на повторна процедура в НКР – от заинтересованите лица.",
    concedentLabel: "Концедент:",
    signatoryLabel: "Име и фамилия:",
    signatureLabel: "Подпис:",
} as const;

const plainTitle =
    "РЕШЕНИЕ ЗА ПРЕКРАТЯВАНЕ НА ПРОЦЕДУРА ЗА ОПРЕДЕЛЯНЕ НА КОНЦЕСИОНЕР";

const titleByType: Record<TerminationDecisionType, string> = {
    [TerminationDecisionType.TerminateOnly]: plainTitle,
    [TerminationDecisionType.TerminateAndRepeatProcedure]: `${plainTitle} И ОТКРИВАНЕ НА ПОВТОРНА ПРОЦЕДУРА`,
    [TerminationDecisionType.TerminateAndNewProcedure]: `${plainTitle} И ОТКРИВАНЕ НА НОВА ПРОЦЕДУРА`,
};

export function getTerminationDecisionDocumentTitle(
    terminationDecisionType: TerminationDecisionType | null,
): string {
    return terminationDecisionType === null
        ? plainTitle
        : titleByType[terminationDecisionType];
}

// A decision that orders a follow-up procedure carries the extra legal basis the
// follow-up rests on: art. 118 para. 2 for a brand-new procedure and para. 3 for
// a repeat of the terminated one (DEC_TERMINATE, p. 4). Neither applies to a
// plain termination.
const newProcedureLegalBasis = "Член 118, ал. 2 от Закона за концесиите";
const repeatProcedureLegalBasis = "Член 118, ал. 3 от Закона за концесиите";

export function getFollowUpProcedureLegalBasis(
    terminationDecisionType: TerminationDecisionType | null,
): string | null {
    if (
        terminationDecisionType ===
        TerminationDecisionType.TerminateAndNewProcedure
    ) {
        return newProcedureLegalBasis;
    }

    if (
        terminationDecisionType ===
        TerminationDecisionType.TerminateAndRepeatProcedure
    ) {
        return repeatProcedureLegalBasis;
    }

    return null;
}

const openingNoticeTypeText: Record<NewProcedureOpeningNoticeType, string> = {
    [NewProcedureOpeningNoticeType.ConcessionNotice]:
        "Обявление за концесия по чл. 72, ал. 2, т. 1 от Закона за концесиите",
    [NewProcedureOpeningNoticeType.PriorInformationNotice]:
        "Обявление за предварителна информация по чл. 72, ал. 2, т. 2 от Закона за концесиите",
    [NewProcedureOpeningNoticeType.NationalNotice]:
        "Национално обявление по чл. 72, ал. 2, т. 3 от Закона за концесиите",
};

export function getNewProcedureOpeningNoticeTypeText(
    noticeType: NewProcedureOpeningNoticeType,
): string {
    return openingNoticeTypeText[noticeType];
}

const repeatProcedureConditionText: Record<
    RepeatProcedureConditionType,
    string
> = {
    [RepeatProcedureConditionType.SameConditionsExceptDeadlines]:
        "Повторната процедура да се проведе при условията на прекратената с това решение процедура за определяне на концесионер, с изключение на сроковете за провеждане й, които са определени в Обявлението за провеждане на повторна процедура.",
    [RepeatProcedureConditionType.WithApprovedChanges]:
        "Повторната процедура да се проведе в съответствие с одобрените с т. 4 промени в публикуваните по партидата на процедурата в Националния концесионен регистър обявление и документация за концесията.",
};

export function getRepeatProcedureConditionText(
    conditionType: RepeatProcedureConditionType,
): string {
    return repeatProcedureConditionText[conditionType];
}

export function formatBulgarianDate(date: Date): string {
    return new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Sofia",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    })
        .format(date)
        .replaceAll("/", ".");
}

export function formatApprovalActClause(
    approvalAct: TerminationApprovalActView,
): string {
    return `${approvalAct.authority}, Решение № ${approvalAct.number} от ${formatBulgarianDate(approvalAct.date)} г.`;
}

// A published notice is cited by its publication number — the registry-minted
// F-XXXXXX for a national notice, the OJ number for a TED one — never by the
// BT-701 notice identifier, a UUID no reader of the decision can look up.
function formatNoticeReference(notice: TerminationPublishedNoticeView): string {
    const publishedOn = `от ${formatBulgarianDate(notice.publishedAt)} г.`;

    return notice.publicationNumber
        ? `№ ${notice.publicationNumber} ${publishedOn}`
        : publishedOn;
}

const openingActCitationName: Record<
    TerminationOpeningDecisionView["kind"],
    string
> = {
    openingDecision: "Решение",
    repeatTerminationDecision:
        "Решение за прекратяване и откриване на повторна процедура",
};

export function formatTerminationText({
    openingDecision,
    openingNotice,
    correctionNotices,
}: Pick<
    TerminationDecisionDocumentViewModel,
    "openingDecision" | "openingNotice" | "correctionNotices"
>): string {
    let text = "Прекратявам процедурата за определяне на концесионер";

    if (openingDecision) {
        text += `, открита с ${openingActCitationName[openingDecision.kind]} № ${openingDecision.decisionNumber} от ${formatBulgarianDate(openingDecision.decisionDate)} г.`;
    }

    if (openingNotice) {
        text += `, за която е публикувано обявление ${formatNoticeReference(openingNotice)}`;
    }

    if (correctionNotices.length > 0) {
        const references = correctionNotices
            .map(formatNoticeReference)
            .join(", ");
        text += ` и обявление за поправка ${references}`;
    }

    // The trailing clauses end on the "г." date abbreviation, which already
    // closes the sentence.
    return text.endsWith(".") ? text : `${text}.`;
}

export function formatNewProcedureOrderText(
    newProcedureConcessionName: string,
): string {
    return `Нареждам да се проведе нова процедура за определяне на концесионер „${newProcedureConcessionName}“.`;
}

export function formatContractEntryConditionText(
    contractEntryCondition: TerminationContractEntryConditionView,
): string {
    return `${contractEntryCondition.condition} в срок ${contractEntryCondition.term}`;
}

export function formatAppealText(
    terminationDecisionType: TerminationDecisionType | null,
): string {
    const { appeal, appealNewProcedureAppend, appealRepeatProcedureAppend } =
        terminationDecisionDocumentText;

    if (
        terminationDecisionType ===
        TerminationDecisionType.TerminateAndNewProcedure
    ) {
        return `${appeal} ${appealNewProcedureAppend}`;
    }

    if (
        terminationDecisionType ===
        TerminationDecisionType.TerminateAndRepeatProcedure
    ) {
        return `${appeal} ${appealRepeatProcedureAppend}`;
    }

    return `${appeal}.`;
}

const plainFileNamePrefix = "Решение за прекратяване";

const fileNamePrefixByType: Record<TerminationDecisionType, string> = {
    [TerminationDecisionType.TerminateOnly]: plainFileNamePrefix,
    [TerminationDecisionType.TerminateAndRepeatProcedure]: `${plainFileNamePrefix} и откриване на повторна процедура`,
    [TerminationDecisionType.TerminateAndNewProcedure]: `${plainFileNamePrefix} и откриване на нова процедура`,
};

const councilApprovalFileNameSuffixByConcedentType: Record<
    ConcedentType,
    string
> = {
    [ConcedentType.State]: "За одобрение от Министерския съвет.pdf",
    [ConcedentType.Municipal]: "За одобрение от Общинския съвет.pdf",
};

export function getTerminationDecisionDocumentFileName(
    documentType: TerminationDecisionDocumentType,
    concedentType: ConcedentType,
    terminationDecisionType: TerminationDecisionType | null,
): string {
    const prefix =
        terminationDecisionType === null
            ? plainFileNamePrefix
            : fileNamePrefixByType[terminationDecisionType];

    switch (documentType) {
        case TerminationDecisionDocumentType.CouncilApproval:
            return `${prefix} — ${councilApprovalFileNameSuffixByConcedentType[concedentType]}`;
        case TerminationDecisionDocumentType.ConcedentSignature:
            return `${prefix} — За подпис от концедента.pdf`;
    }
}
