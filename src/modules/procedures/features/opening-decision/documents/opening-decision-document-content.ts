import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import {
    article17ClauseByGrantorType,
    toGrantorType,
} from "@/building-blocks/domain/decisions";
import { OpeningDecisionAnnouncementType } from "../domain/opening-decision-announcement-type";
import { OpeningDecisionDocumentType } from "../domain/opening-decision-document-type";

export interface OpeningDecisionApprovalActView {
    readonly authority: string;
    readonly number: string;
    readonly date: Date;
}

export interface OpeningDecisionEntryConditionView {
    readonly conditionText: string;
    readonly term: string;
}

export interface OpeningDecisionDocumentViewModel {
    readonly documentType: OpeningDecisionDocumentType;
    readonly concedentType: ConcedentType;
    readonly isJointProcedure: boolean;
    readonly concedentName: string;
    readonly concessionName: string;
    readonly announcementType: OpeningDecisionAnnouncementType | null;
    readonly additionalLegalBasis: string | null;
    readonly approvalAct: OpeningDecisionApprovalActView | null;
    readonly hasEntryConditions: boolean;
    readonly entryConditions: readonly OpeningDecisionEntryConditionView[];
    readonly additionalOperativeClauses: readonly string[];
    readonly signatoryName: string | null;
}

export const openingDecisionDocumentText = {
    title: "РЕШЕНИЕ ЗА ОТКРИВАНЕ НА ПРОЦЕДУРА ЗА ОПРЕДЕЛЯНЕ НА КОНЦЕСИОНЕР",
    numberAndDatePlaceholder: "№ ………….… от ……………… г.",
    legalBasisIntro:
        "На основание чл. 71, ал. 1 и чл. 72, ал. 1 от Закона за концесиите, във връзка с:",
    additionalLegalBasisIntro: "както и във връзка с:",
    motives: "и въз основа на мотиви, изложени в обосновката на концесията,",
    approvesDocumentation:
        "Одобрявам документация за концесията по чл. 78 от Закона за концесиите.",
    entryConditionsIntro:
        "Определям условия за влизането в сила на концесионния договор в съответствие с чл. 125, ал. 2 от Закона за концесиите:",
    appeal: "Решението подлежи на обжалване пред Комисията за защита на конкуренцията в 10-дневен срок от публикуването в Националния концесионен регистър на обявлението по т. 2.",
    appealAdditionalInformation:
        "Допълнителна информация относно обжалването е посочена в обявлението по т. 2.",
    concedentLabel: "Концедент:",
    signatoryLabel: "Име и фамилия:",
    signatureLabel: "Подпис:",
} as const;

export function getLegalBasisConcedentClause({
    concedentType,
    isJointProcedure,
}: {
    readonly concedentType: ConcedentType;
    readonly isJointProcedure: boolean;
}): string {
    return article17ClauseByGrantorType[
        toGrantorType(concedentType, isJointProcedure)
    ];
}

const announcementTypeText: Record<OpeningDecisionAnnouncementType, string> = {
    [OpeningDecisionAnnouncementType.ConcessionNotice]:
        "Обявление за концесия по чл. 72, ал. 2, т. 1 от Закона за концесиите",
    [OpeningDecisionAnnouncementType.PriorInformation]:
        "Обявление за предварителна информация по чл. 72, ал. 2, т. 2 от Закона за концесиите",
    [OpeningDecisionAnnouncementType.National]:
        "Национално обявление по чл. 72, ал. 2, т. 3 от Закона за концесиите",
};

export function getAnnouncementTypeText(
    announcementType: OpeningDecisionAnnouncementType,
): string {
    return announcementTypeText[announcementType];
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
    approvalAct: OpeningDecisionApprovalActView,
): string {
    return `Проектът на решението е одобрен от ${approvalAct.authority} — Решение № ${approvalAct.number} от ${formatBulgarianDate(approvalAct.date)} г.`;
}

const councilApprovalFileNameByConcedentType: Record<ConcedentType, string> = {
    [ConcedentType.State]:
        "Решение за откриване — За одобрение от Министерския съвет.pdf",
    [ConcedentType.Municipal]:
        "Решение за откриване — За одобрение от Общинския съвет.pdf",
};

export function getOpeningDecisionDocumentFileName(
    documentType: OpeningDecisionDocumentType,
    concedentType: ConcedentType,
): string {
    switch (documentType) {
        case OpeningDecisionDocumentType.PreliminaryControl:
            return "Решение за откриване — За предварителен контрол.pdf";
        case OpeningDecisionDocumentType.CouncilApproval:
            return councilApprovalFileNameByConcedentType[concedentType];
        case OpeningDecisionDocumentType.ConcedentSignature:
            return "Решение за откриване — За подпис от концедента.pdf";
    }
}

// The signed upload is the concedent's own file, so it is renamed on the way out
// rather than carrying whatever the signing tool produced.
export const signedOpeningDecisionFileName =
    "Решение за откриване — Подписано.pdf";
