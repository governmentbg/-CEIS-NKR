import { formatDecimal } from "@/building-blocks/application/format";
import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import {
    article17ClauseByGrantorType,
    toGrantorType,
} from "@/building-blocks/domain/decisions";
import { countries } from "@/building-blocks/domain/nomenclatures";
import type {
    AwardedParticipant,
    AwardedParticipantGroupMember,
} from "../domain/concessionaire-selection-decision";
import { ConcessionaireSelectionDecision } from "../domain/concessionaire-selection-decision";
import { ConcessionaireSelectionDecisionKind } from "../domain/concessionaire-selection-decision-kind";
import { ContractSigningSubject } from "../domain/contract-signing-subject";
import { SecondRankAwardReason } from "../domain/second-rank-award-reason";

export interface ConcessionaireSelectionOpeningDecisionView {
    readonly kind: "openingDecision" | "repeatTerminationDecision";
    readonly decisionNumber: string;
    readonly decisionDate: Date;
}

export interface ConcessionaireSelectionPreviousAwardDecisionView {
    readonly decisionNumber: string;
    readonly decisionDate: Date;
}

interface ConcessionaireSelectionDecisionDocumentCommonViewModel {
    readonly concedentType: ConcedentType;
    readonly isJointProcedure: boolean;
    readonly grantorTitle: string;
    readonly concessionName: string;
    readonly openingDecision: ConcessionaireSelectionOpeningDecisionView | null;
    readonly additionalLegalBasis: string | null;
    readonly otherFactualCircumstances: string | null;
    readonly awardedParticipant: AwardedParticipant;
    readonly technicalFunctionalRequirements: readonly string[];
    readonly concessionValue: number;
    readonly otherFinancialEconomicRequirements: readonly string[];
    readonly legalRequirements: readonly string[];
    readonly contractSigningSubject: ContractSigningSubject;
    readonly contractSigningTermDays: number;
    readonly additionalDispositiveItems: readonly string[];
    readonly motives: string;
    readonly signatoryName: string | null;
    readonly decisionNumber: string | null;
    readonly decisionDate: Date | null;
}

export interface FirstRankedDecisionDocumentViewModel
    extends ConcessionaireSelectionDecisionDocumentCommonViewModel {
    readonly kind: typeof ConcessionaireSelectionDecisionKind.FirstRanked;
    readonly commissionAppointmentGrantor: string;
    readonly commissionProtocolNumber: string;
    readonly commissionProtocolDate: Date;
    readonly commissionAppointmentAct: string;
}

export interface SecondRankedDecisionDocumentViewModel
    extends ConcessionaireSelectionDecisionDocumentCommonViewModel {
    readonly kind: typeof ConcessionaireSelectionDecisionKind.SecondRanked;
    readonly previousAwardDecision: ConcessionaireSelectionPreviousAwardDecisionView;
    readonly secondRankAwardReason: SecondRankAwardReason;
    readonly improvementConditionRequired: boolean;
    readonly improvementConditions: string | null;
}

export type ConcessionaireSelectionDecisionDocumentViewModel =
    | FirstRankedDecisionDocumentViewModel
    | SecondRankedDecisionDocumentViewModel;

export const concessionaireSelectionDecisionDocumentText = {
    title: "РЕШЕНИЕ ЗА ОПРЕДЕЛЯНЕ НА КОНЦЕСИОНЕР",
    secondRankTitleLines: [
        "РЕШЕНИЕ ЗА ОПРЕДЕЛЯНЕ НА КОНЦЕСИОНЕР",
        "НА КЛАСИРАНИЯ НА ВТОРО МЯСТО УЧАСТНИК",
        "по чл. 121, ал. 2 от Закона за концесиите",
    ],
    numberAndDatePlaceholder: "№ ……….. от ………….. г.",
    additionalLegalBasisIntro: "и във връзка с:",
    awardIntro:
        "Определям за концесионер класираният на първо място от Комисията участник в процедурата за определяне на концесионер",
    secondRankAwardIntro:
        "Определям за концесионер класираният на второ място участник в процедурата за определяне на концесионер",
    specificationIntro:
        "В съответствие с чл. 116, ал. 2 от Закона за концесиите и с офертата на участника, определен за концесионер, конкретизирам:",
    technicalRequirementsTitle: "Техническите и функционалните изисквания:",
    financialRequirementsTitle: "Финансово-икономическите изисквания:",
    legalRequirementsTitle: "Правните изисквания",
    improvementConditionIntro:
        "Поставям условие за подобряване на предложенията по критериите за възлагане:",
    contractSigningSubjectIntro: "Концесионният договор да се сключи с:",
    motivesLabel: "Мотиви за решението:",
    groupMembersIntro: "Участници в групата:",
    groupRepresentativeLabel:
        "Оператор, който представлява групата / водещ партньор:",
    concedentLabel: "Концедент:",
    signatoryLabel: "Име и фамилия:",
    signatureLabel: "Подпис:",
} as const;

const documentFileNameByKind: Record<
    ConcessionaireSelectionDecisionKind,
    string
> = {
    [ConcessionaireSelectionDecisionKind.FirstRanked]:
        "Решение за определяне на концесионер — За подпис от концедента.pdf",
    [ConcessionaireSelectionDecisionKind.SecondRanked]:
        "Решение за определяне на концесионер на класирания на второ място участник — За подпис от концедента.pdf",
};

export function getConcessionaireSelectionDecisionDocumentFileName(
    kind: ConcessionaireSelectionDecisionKind,
): string {
    return documentFileNameByKind[kind];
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

// The second-place decision determines a different participant, so its first
// option says "with this decision" — without it the text would read as if the
// contract were signed with whoever the previous decision named.
const contractSigningSubjectTextByKind: Record<
    ConcessionaireSelectionDecisionKind,
    Record<ContractSigningSubject, string>
> = {
    [ConcessionaireSelectionDecisionKind.FirstRanked]: {
        [ContractSigningSubject.AwardedParticipant]:
            "Участника, определен за концесионер",
        [ContractSigningSubject.ProjectCompanyArt21]:
            "Проектно дружество по чл. 21 от Закона за концесиите",
        [ContractSigningSubject.PublicPrivateCompanyArt22]:
            "Публично-частно дружество по чл. 22 от Закона за концесиите",
    },
    [ConcessionaireSelectionDecisionKind.SecondRanked]: {
        [ContractSigningSubject.AwardedParticipant]:
            "Участника, определен за концесионер с това решение",
        [ContractSigningSubject.ProjectCompanyArt21]:
            "Проектно дружество по чл. 21 от Закона за концесиите",
        [ContractSigningSubject.PublicPrivateCompanyArt22]:
            "Публично-частно дружество по чл. 22 от Закона за концесиите",
    },
};

export function getContractSigningSubjectText({
    kind,
    contractSigningSubject,
}: {
    readonly kind: ConcessionaireSelectionDecisionKind;
    readonly contractSigningSubject: ContractSigningSubject;
}): string {
    return contractSigningSubjectTextByKind[kind][contractSigningSubject];
}

// Stored without a trailing full stop so the ground sentence can close itself
// once the other factual circumstances have been appended.
const secondRankAwardReasonText: Record<SecondRankAwardReason, string> = {
    [SecondRankAwardReason.MissingEvidence]:
        "не е представил доказателства по чл. 121, ал. 1 от Закона за концесиите, които удостоверяват декларираните със заявлението факти и обстоятелства относно основанията за изключване и/или условията за участие",
    [SecondRankAwardReason.RefusedContract]:
        "отказал е да сключи концесионен договор",
};

export function getSecondRankAwardReasonText(
    reason: SecondRankAwardReason,
): string {
    return secondRankAwardReasonText[reason];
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

export function formatConcessionValue(value: number): string {
    return formatDecimal(value, "bg", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        useGrouping: true,
    });
}

export function formatDecisionNumberAndDate({
    decisionNumber,
    decisionDate,
}: {
    readonly decisionNumber: string | null;
    readonly decisionDate: Date | null;
}): string {
    if (!decisionNumber || !decisionDate) {
        return concessionaireSelectionDecisionDocumentText.numberAndDatePlaceholder;
    }

    return `№ ${decisionNumber} от ${formatBulgarianDate(decisionDate)} г.`;
}

export function formatLegalBasisParagraph({
    kind,
    concedentType,
    isJointProcedure,
    additionalLegalBasis,
}: {
    readonly kind: ConcessionaireSelectionDecisionKind;
    readonly concedentType: ConcedentType;
    readonly isJointProcedure: boolean;
    readonly additionalLegalBasis: string | null;
}): string {
    const base = `${ConcessionaireSelectionDecision.legalBasisBaseByKind[kind]} ${getLegalBasisConcedentClause({ concedentType, isJointProcedure })}`;

    if (!additionalLegalBasis?.trim()) {
        return base;
    }

    return `${base} ${concessionaireSelectionDecisionDocumentText.additionalLegalBasisIntro} ${additionalLegalBasis.trim()}`;
}

export function formatCommissionProtocolParagraph({
    commissionProtocolNumber,
    commissionProtocolDate,
    concessionName,
    commissionAppointmentAct,
    commissionAppointmentGrantor,
    otherFactualCircumstances,
}: {
    readonly commissionProtocolNumber: string;
    readonly commissionProtocolDate: Date;
    readonly concessionName: string;
    readonly commissionAppointmentAct: string;
    readonly commissionAppointmentGrantor: string;
    readonly otherFactualCircumstances: string | null;
}): string {
    const base = `Въз основа на протокол по чл. 104, ал. 1 от Закона за концесиите № ${commissionProtocolNumber} от дата ${formatBulgarianDate(commissionProtocolDate)} на комисия за провеждане на процедура за определяне на концесионер (Комисията) за концесия: ${concessionName}, назначена със ${commissionAppointmentAct} на ${commissionAppointmentGrantor}`;

    if (!otherFactualCircumstances?.trim()) {
        return base;
    }

    return `${base} и ${otherFactualCircumstances.trim()}`;
}

// The образец prints the chosen reason with a full stop and then appends the
// other factual circumstances, which would read "…договор. и …". The sentence is
// composed and closed once instead, exactly as the first decision's commission
// paragraph is.
export function formatSecondRankGroundParagraph({
    previousAwardDecision,
    secondRankAwardReason,
    otherFactualCircumstances,
}: {
    readonly previousAwardDecision: ConcessionaireSelectionPreviousAwardDecisionView;
    readonly secondRankAwardReason: SecondRankAwardReason;
    readonly otherFactualCircumstances: string | null;
}): string {
    const base = `Във връзка с Решение на концедента № ${previousAwardDecision.decisionNumber} от ${formatBulgarianDate(previousAwardDecision.decisionDate)} г. за определяне за концесионер на класирания на първо място участник и тъй като в срока по това решение участникът, определен за концесионер: ${getSecondRankAwardReasonText(secondRankAwardReason)}`;

    if (!otherFactualCircumstances?.trim()) {
        return `${base}.`;
    }

    return `${base} и ${otherFactualCircumstances.trim()}.`;
}

const openingActCitationName: Record<
    ConcessionaireSelectionOpeningDecisionView["kind"],
    string
> = {
    openingDecision: "Решение",
    repeatTerminationDecision:
        "Решение за прекратяване и откриване на повторна процедура",
};

export function formatAwardIntro({
    kind,
    openingDecision,
    concessionName,
}: {
    readonly kind: ConcessionaireSelectionDecisionKind;
    readonly openingDecision: ConcessionaireSelectionOpeningDecisionView | null;
    readonly concessionName: string;
}): string {
    const text = concessionaireSelectionDecisionDocumentText;
    const openingClause = openingDecision
        ? `, открита с ${openingActCitationName[openingDecision.kind]} № ${openingDecision.decisionNumber} от ${formatBulgarianDate(openingDecision.decisionDate)} г.`
        : "";

    if (kind === ConcessionaireSelectionDecisionKind.FirstRanked) {
        return `${text.awardIntro}${openingClause}:`;
    }

    return `${text.secondRankAwardIntro}${openingClause} за концесия ${concessionName}:`;
}

export function formatParticipant(
    participant: Pick<
        AwardedParticipant,
        "name" | "registrationData" | "nationality"
    >,
): string {
    // Decisions saved before nationality became a country code hold free text;
    // it is printed as stored rather than dropped.
    const nationality =
        countries.getById(participant.nationality)?.name ??
        participant.nationality;

    return `${participant.name}; ${participant.registrationData}; ${nationality}`;
}

export function formatGroupMember(
    member: AwardedParticipantGroupMember,
): string {
    return `${member.name}; ${member.registrationData}`;
}

export function formatConcessionValueItem(value: number): string {
    return `Стойност на концесията ${formatConcessionValue(value)} EUR`;
}

export function formatContractSigningTerm(days: number): string {
    return `Концесионният договор да се сключи в срок: ${days} дни, който започва да тече от 15-ия ден след уведомяване на заинтересованите участници за това решение, ако срещу него не е подадена жалба; датата на влизане в сила на решението или на определението, с което е допуснато предварително изпълнение, ако срещу това решение има подадена жалба или от дата на влизане в сила на решение по жалбата.`;
}

export function formatMotives(motives: string): string {
    return `${concessionaireSelectionDecisionDocumentText.motivesLabel} ${motives}`;
}
