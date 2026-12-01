import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import {
    article17ClauseByGrantorType,
    toGrantorType,
} from "@/building-blocks/domain/decisions";
import { AmendmentDecisionLegalBasis } from "../domain/amendment-decision-legal-basis";

export interface AmendmentDecisionDocumentationChangeView {
    readonly documentSectionReference: string;
    readonly oldText: string;
    readonly newText: string;
}

export interface AmendmentDecisionDocumentViewModel {
    readonly concedentName: string;
    readonly concedentType: ConcedentType;
    readonly isJointProcedure: boolean;
    readonly concessionName: string;
    readonly procedureOfficialId: string;
    readonly legalBasisCorrection: readonly AmendmentDecisionLegalBasis[];
    readonly additionalLegalBasis: string | null;
    readonly factualCircumstances: string | null;
    readonly hasDocumentationChanges: boolean;
    readonly documentationChanges: readonly AmendmentDecisionDocumentationChangeView[];
    readonly additionalDispositiveItems: readonly string[];
    readonly signatoryName: string | null;
}

export const amendmentDecisionDocumentText = {
    title: "РЕШЕНИЕ ЗА ПОПРАВКА",
    numberAndDatePlaceholder: "№ …….. от …….… г.",
    concedentLegalBasisIntro: "и във връзка с:",
    additionalLegalBasisIntro: "както и във връзка с:",
    documentationChangesIntro:
        "Одобрявам поправки в Документацията за концесията по чл. 78 от Закона за концесиите:",
    documentationChangesColumns: {
        rowNumber: "№ по ред",
        documentSectionReference:
            "№ на раздел, точка от раздел, страница на документацията",
        oldText: "Вместо",
        newText: "Да се чете",
    },
    concedentLabel: "Концедент:",
    signatoryLabel: "Име и фамилия:",
    signatureLabel: "Подпис:",
} as const;

export const amendmentDecisionDocumentFileName =
    "Решение за поправка — За подпис от концедента.pdf";

// The signed upload is the concedent's own file, so it is renamed on the way out
// rather than carrying whatever the signing tool produced.
export const signedAmendmentDecisionFileName =
    "Решение за поправка — Подписано.pdf";

const legalBasisCorrectionText: Record<AmendmentDecisionLegalBasis, string> = {
    [AmendmentDecisionLegalBasis.Art79_4_5]:
        "Член 79, ал. 4 и 5 от Закона за концесиите",
    [AmendmentDecisionLegalBasis.Art81_2]:
        "Член 81, ал. 2 от Закона за концесиите",
    [AmendmentDecisionLegalBasis.Art94_2_3]:
        "Член 94, ал. 2 и 3 от Закона за концесиите",
};

export function getLegalBasisCorrectionText(
    legalBasis: AmendmentDecisionLegalBasis,
): string {
    return legalBasisCorrectionText[legalBasis];
}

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

export function formatCorrectionNoticeApproval(concessionName: string): string {
    return `Одобрявам Обявление за поправка на обявление за откриване на процедура за определяне на концесионер за концесия ${concessionName}.`;
}

const notificationCorrectionOnly =
    "По партидата се публикува и обявлението за поправка по т. 1.";
const notificationCorrectionAndDocumentation =
    "По партидата се публикуват и обявлението за поправка по т. 1. и поправената в съответствие с т. 2. документация за концесията.";

export function formatNotificationText({
    procedureOfficialId,
    hasDocumentationChanges,
}: {
    readonly procedureOfficialId: string;
    readonly hasDocumentationChanges: boolean;
}): string {
    const publication = hasDocumentationChanges
        ? notificationCorrectionAndDocumentation
        : notificationCorrectionOnly;

    return `Съобщаването на решението се извършва чрез неговото публикуване по партидата на процедурата ${procedureOfficialId}. ${publication}`;
}
