import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionTerminationBreachingParty } from "../domain/concession-termination-breaching-party";
import { ConcessionTerminationLegalBasis } from "../domain/concession-termination-legal-basis";
import type { TerminationInfoLaw } from "../domain/termination-info-law";

export const missingValue = "—";

export const concessionTerminationInfoDocumentFileName =
    "Информация за прекратяване на концесионен договор.pdf";

export interface ConcessionTerminationInfoConcessionSummary {
    readonly concessionName: string;
    readonly contractSignedOn: Date | null;
    readonly contractStartsOn: Date | null;
    readonly concessionaireName: string | null;
    readonly registrationLines: readonly string[];
    readonly municipalities: readonly string[];
    readonly districts: readonly string[];
}

export interface ConcessionTerminationInfoDocumentData {
    readonly law: TerminationInfoLaw;
    readonly depositName: string | null;
    readonly depositSections: string | null;
    readonly resourceType: string | null;
    readonly terminationDate: Date | null;
    readonly legalBasis: ConcessionTerminationLegalBasis | null;
    readonly otherContractualBasis: string | null;
    readonly additionalInformation: string | null;
    readonly signatoryName: string | null;
    readonly actName: string | null;
    readonly actNumber: string | null;
    readonly actDate: Date | null;
    readonly stateEnterpriseOtherCondition: string | null;
    readonly otherBasis: string | null;
    readonly objectAcceptanceDate: Date | null;
    readonly handoverProtocolNumber: string | null;
    readonly handoverProtocolDate: Date | null;
    readonly breachingParty: ConcessionTerminationBreachingParty | null;
    readonly otherLegalBasis: string | null;
}

export interface ConcessionTerminationInfoDocumentViewModel {
    readonly law: TerminationInfoLaw;
    readonly concessionName: string;
    readonly objectSentence: string;
    readonly contractSignedOn: string;
    readonly contractStartsOn: string;
    readonly concessionaire: string;
    readonly terminationDate: string;
    readonly act: string;
    readonly legalBasis: string;
    readonly objectAcceptanceDate: string;
    readonly handoverProtocol: string;
    readonly additionalInformation: string | null;
    readonly signatureTitle: string;
    readonly signatoryName: string;
}

export const concessionTerminationInfoDocumentText = {
    title: "ФОРМУЛЯР С ИНФОРМАЦИЯ ЗА ПРЕКРАТЯВАНЕ НА КОНЦЕСИОНЕН ДОГОВОР",
    subtitleByLaw: {
        [ConcessionLaw.Zpb]: "ЗА ДОБИВ НА ПОДЗЕМНИ БОГАТСТВА",
        [ConcessionLaw.Zuchk]: "ЗА МОРСКИ ПЛАЖ",
    },
    legalReferenceByLaw: {
        [ConcessionLaw.Zpb]: "по чл. 71б от Закона за подземните богатства",
        [ConcessionLaw.Zuchk]:
            "по чл. 8ш, ал. 12 от Закона за устройството на Черноморското крайбрежие",
    },
    zpb: {
        concessionSection: "Раздел I. Информация за концесията:",
        concessionName: "1.1. Наименование:",
        concessionObject: "1.2. Обект на концесията:",
        contractSection: "Раздел II. Информация за концесионния договор:",
        terminationSection: "Раздел III. Данни за прекратяването:",
        terminationDate: "1. Дата на прекратяване:",
        act: "2. Акт за прекратяване на концесионния договор:",
        legalBasis:
            "3. Правно основание за прекратяване на концесионния договор:",
        objectAcceptanceDate:
            "4. Дата на приемане на обекта на концесията от комисия, назначена от министъра на енергетиката:",
        handoverProtocol:
            "5. Протокол за предаване и приемане на обекта на концесията (констативен протокол за отказ/невъзможност за предаване на обекта на концесията):",
        otherInformation: "Раздел IV. Друга информация относно прекратяването:",
    },
    zuchk: {
        concessionName: "Раздел I. Наименование на концесията:",
        contractSection: "Раздел II. Информация за концесионния договор:",
        terminationDate:
            "Раздел III. Дата на прекратяване на концесионния договор:",
        legalBasis:
            "Раздел IV. Правно основание за прекратяване на концесионния договор:",
        otherInformation: "Раздел V. Друга информация относно прекратяването:",
    },
    contractSignedOn: "1.1. Дата на сключване:",
    contractStartsOn: "1.2. Дата на влизане в сила:",
    concessionaire: "1.3. Концесионер:",
    registration: "ЕИК (друга приложима информация за регистрация):",
    dateLine: "Дата: ..................................",
    signatureLine: "Подпис: ..................................",
} as const;

const zpbLegalBasisText: Partial<
    Record<ConcessionTerminationLegalBasis, string>
> = {
    [ConcessionTerminationLegalBasis.TermExpiration]:
        "Чл. 67, ал. 2, т. 1 от ЗПБ – изтичане на срока на концесията.",
    [ConcessionTerminationLegalBasis.ObjectiveImpossibility]:
        "Чл. 67, ал. 2, т. 2 от ЗПБ – обективна невъзможност за осъществяване на дейностите по концесията.",
    [ConcessionTerminationLegalBasis.Insolvency]:
        "Чл. 67, ал. 2, т. 3 от ЗПБ – влязло в сила решение за обявяване на концесионера в несъстоятелност.",
    [ConcessionTerminationLegalBasis.MutualAgreement]:
        "Чл. 67, ал. 2, т. 4 от ЗПБ – по взаимно съгласие.",
    [ConcessionTerminationLegalBasis.CourtArbitrationDecision]:
        "Чл. 67, ал. 2, т. 6 от ЗПБ – по силата на съдебно или арбитражно решение.",
    [ConcessionTerminationLegalBasis.MiningNotStarted]:
        "Чл. 67, ал. 2, т. 7 от ЗПБ – не е започнал добив на подземни богатства в 3-годишен срок по причини, за които концесионерът отговаря.",
    [ConcessionTerminationLegalBasis.OtherContractualGround]:
        "Чл. 67, ал. 2, т. 8 от ЗПБ – друго предвидено в договора основание:",
    [ConcessionTerminationLegalBasis.ConcessionaireTerminated]:
        "Чл. 67, ал. 4 от ЗПБ – прекратяване на търговеца-концесионер или смърт на физическото лице.",
    [ConcessionTerminationLegalBasis.StateEnterpriseTerminated]:
        "Чл. 67, ал. 5, т. 2 от ЗПБ – прекратяване на дейността на държавното предприятие.",
    [ConcessionTerminationLegalBasis.StateEnterpriseProhibitionBreach]:
        "Чл. 67, ал. 5, т. 3 от ЗПБ – нарушаване от държавното предприятие на забраната по чл. 66а, ал. 1, т. 2 от ЗПБ.",
    [ConcessionTerminationLegalBasis.StateEnterpriseOtherCondition]:
        "Чл. 67, ал. 5, т. 4 от ЗПБ – настъпване на друго условие, определено със закона, с който е образувано държавното предприятие:",
    [ConcessionTerminationLegalBasis.SuspensionCauseNotRemoved]:
        "Чл. 69, ал. 1, т. 1 от ЗПБ – действието на концесията е било спряно и концесионерът не е отстранил причините в срока по чл. 68, ал. 2 от ЗПБ.",
    [ConcessionTerminationLegalBasis.PublicSafetyRisk]:
        "Чл. 69, ал. 1, т. 2 от ЗПБ – възникнала опасност за националната сигурност, за отбраната на страната, за околната среда, за водите, за безопасността на населението и човешкото здраве, от разрушаване или увреждане на културни ценности или от увреждане на пътища от републиканската пътна мрежа.",
    [ConcessionTerminationLegalBasis.EnvironmentalRequirementsBreach]:
        "Чл. 69, ал. 1, т. 3 от ЗПБ – неспазване от концесионера на изискванията за опазване на земните недра и рационалното използване на подземните богатства, за опазване на околната среда и рекултивация на нарушените терени или за управление на минните отпадъци.",
    [ConcessionTerminationLegalBasis.Other]: "Друго основание:",
};

const zuchkLegalBasisText: Partial<
    Record<ConcessionTerminationLegalBasis, string>
> = {
    [ConcessionTerminationLegalBasis.TermExpiration]:
        "Чл. 8ш, ал. 1 от ЗУЧК – изтичане на срока на концесията.",
    [ConcessionTerminationLegalBasis.ExclusionAtSigning]:
        "Чл. 8ш, ал. 2 от ЗУЧК – наличие на доказателства, че към датата на сключването на концесионния договор за концесионера е било налице основание за изключване.",
    [ConcessionTerminationLegalBasis.ObjectDestroyed]:
        "Чл. 8ш, ал. 3, т. 1 от ЗУЧК – пълно погиване на обекта на концесията.",
    [ConcessionTerminationLegalBasis.CompanyTerminated]:
        "Чл. 8ш, ал. 3, т. 2 от ЗУЧК – прекратяване на дружеството-концесионер.",
    [ConcessionTerminationLegalBasis.Insolvency]:
        "Чл. 8ш, ал. 3, т. 3 от ЗУЧК – обявяване в несъстоятелност на концесионера.",
    [ConcessionTerminationLegalBasis.CourtTermination]:
        "Чл. 8ш, ал. 3, т. 4 от ЗУЧК – съдебно решение за прекратяване на концесионния договор.",
    [ConcessionTerminationLegalBasis.PublicSafetyRisk]:
        "Чл. 8ш, ал. 5, т. 1 от ЗУЧК – последващо възникване на опасност за националната сигурност и отбраната на страната, за живота и здравето на гражданите, за околната среда, за защитените територии, зони и обекти и за обществения ред.",
    [ConcessionTerminationLegalBasis.ExclusionNotReported]:
        "Чл. 8ш, ал. 5, т. 2, предложение първо от ЗУЧК – концесионерът не е уведомил концедента за настъпване на основание за изключване в срока по чл. 8с, ал. 2 от ЗУЧК.",
    [ConcessionTerminationLegalBasis.ExclusionMeasuresNotTaken]:
        "Чл. 8ш, ал. 5, т. 2, предложение второ от ЗУЧК – концесионерът е уведомил концедента за настъпването на основание за изключване, но не е предприел в срок посочените мерки за отстраняване на последиците и за ефективното предотвратяване на бъдещи случаи на неправомерни прояви.",
    [ConcessionTerminationLegalBasis.RestructuringWithoutConsent]:
        "Чл. 8ш, ал. 5, т. 3, буква „а“ от ЗУЧК – извършено преобразуване на концесионера без да е прието решение на концедента, с което дава съгласие за замяна на концесионера.",
    [ConcessionTerminationLegalBasis.RestructuringConsentRefused]:
        "Чл. 8ш, ал. 5, т. 3, буква „б“ от ЗУЧК – извършено преобразуване на концесионера при прието решение на концедента, с което отказва замяната на концесионера.",
    [ConcessionTerminationLegalBasis.MutualAgreement]:
        "Чл. 8ш, ал. 6 от ЗУЧК – по взаимно съгласие.",
    [ConcessionTerminationLegalBasis.ContractBreach]:
        "Чл. 8ш, ал. 7 от ЗУЧК – неизпълнение на задължение по концесионния договор",
    [ConcessionTerminationLegalBasis.OtherLegalGround]:
        "Чл. 8ш, ал. 3, т. 5 или ал. 6 от ЗУЧК – на друго основание, предвидено в закон:",
    [ConcessionTerminationLegalBasis.OtherContractualGround]:
        "Чл. 8ш, ал. 3, т. 5 или ал. 6 от ЗУЧК – на друго основание, предвидено с концесионния договор:",
    [ConcessionTerminationLegalBasis.ContractInvalid]:
        "Чл. 8ш, ал. 10 от ЗУЧК – обявяване на концесионния договор за недействителен с влязло в сила съдебно решение.",
};

const legalBasisTextByLaw: Record<
    TerminationInfoLaw,
    Partial<Record<ConcessionTerminationLegalBasis, string>>
> = {
    [ConcessionLaw.Zpb]: zpbLegalBasisText,
    [ConcessionLaw.Zuchk]: zuchkLegalBasisText,
};

const breachingPartyText: Record<ConcessionTerminationBreachingParty, string> =
    {
        [ConcessionTerminationBreachingParty.Concessionaire]:
            "от страна на концесионера",
        [ConcessionTerminationBreachingParty.Grantor]:
            "от страна на концедента",
    };

export function formatTerminationInfoDate(date: Date | null): string {
    if (!date) {
        return missingValue;
    }

    return new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Sofia",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    })
        .format(date)
        .replaceAll("/", ".");
}

function orMissing(value: string | null | undefined): string {
    const text = value?.trim();
    return text ? text : missingValue;
}

export function joinBulgarianList(items: readonly string[]): string {
    if (items.length <= 1) {
        return items.join("");
    }

    return `${items.slice(0, -1).join(", ")} и ${items.at(-1)}`;
}

export function buildRegistrationLines({
    isGroup,
    registrationData,
    groupMembers,
}: {
    readonly isGroup: boolean | null;
    readonly registrationData: string | null;
    readonly groupMembers: readonly {
        readonly name: string;
        readonly registrationData: string;
    }[];
}): string[] {
    if (isGroup) {
        return groupMembers.map(
            (member) => `${member.name} – ${member.registrationData}`,
        );
    }

    return registrationData?.trim() ? [registrationData.trim()] : [];
}

function splitSections(depositSections: string | null): string[] {
    return (depositSections ?? "")
        .split(",")
        .map((section) => section.trim())
        .filter((section) => section !== "");
}

function pluralClause(
    singular: string,
    plural: string,
    items: readonly string[],
): string {
    if (items.length === 0) {
        return `${singular} ${missingValue}`;
    }

    const label = items.length > 1 ? plural : singular;

    return `${label} ${joinBulgarianList(items)}`;
}

export function buildZpbObjectSentence({
    depositName,
    depositSections,
    resourceType,
    municipalities,
    districts,
}: {
    readonly depositName: string | null;
    readonly depositSections: string | null;
    readonly resourceType: string | null;
    readonly municipalities: readonly string[];
    readonly districts: readonly string[];
}): string {
    const sections = splitSections(depositSections);
    const sectionLabel = sections.length > 1 ? "участъци" : "участък";
    const sectionClause =
        sections.length === 0 ? "" : `, ${sectionLabel} ${sections.join(", ")}`;

    return `находище ${orMissing(depositName)}${sectionClause}, за добив на ${orMissing(resourceType)}, находящо се на територията на ${pluralClause("община", "общини", municipalities)}, ${pluralClause("област", "области", districts)}.`;
}

export function getLegalBasisText(
    data: ConcessionTerminationInfoDocumentData,
): string {
    if (data.legalBasis === null) {
        return missingValue;
    }

    const text = legalBasisTextByLaw[data.law][data.legalBasis] ?? missingValue;

    switch (data.legalBasis) {
        case ConcessionTerminationLegalBasis.OtherContractualGround:
            return `${text} ${orMissing(data.otherContractualBasis)}`;
        case ConcessionTerminationLegalBasis.StateEnterpriseOtherCondition:
            return `${text} ${orMissing(data.stateEnterpriseOtherCondition)}`;
        case ConcessionTerminationLegalBasis.Other:
            return `${text} ${orMissing(data.otherBasis)}`;
        case ConcessionTerminationLegalBasis.OtherLegalGround:
            return `${text} ${orMissing(data.otherLegalBasis)}`;
        case ConcessionTerminationLegalBasis.ContractBreach:
            return data.breachingParty
                ? `${text} ${breachingPartyText[data.breachingParty]}.`
                : `${text}.`;
        default:
            return text;
    }
}

export function formatSignatureTitle(concedentName: string): string {
    return `${concedentName.toLocaleUpperCase("bg")}:`;
}

function formatConcessionaire(
    summary: ConcessionTerminationInfoConcessionSummary,
): string {
    const registration =
        summary.registrationLines.length === 0
            ? missingValue
            : summary.registrationLines.join("; ");

    return `${orMissing(summary.concessionaireName)}; ${concessionTerminationInfoDocumentText.registration} ${registration}`;
}

export function buildConcessionTerminationInfoDocumentViewModel({
    data,
    concession,
    concedentName,
}: {
    readonly data: ConcessionTerminationInfoDocumentData;
    readonly concession: ConcessionTerminationInfoConcessionSummary;
    readonly concedentName: string;
}): ConcessionTerminationInfoDocumentViewModel {
    return {
        law: data.law,
        concessionName: orMissing(concession.concessionName),
        objectSentence: buildZpbObjectSentence({
            depositName: data.depositName,
            depositSections: data.depositSections,
            resourceType: data.resourceType,
            municipalities: concession.municipalities,
            districts: concession.districts,
        }),
        contractSignedOn: formatTerminationInfoDate(
            concession.contractSignedOn,
        ),
        contractStartsOn: formatTerminationInfoDate(
            concession.contractStartsOn,
        ),
        concessionaire: formatConcessionaire(concession),
        terminationDate: formatTerminationInfoDate(data.terminationDate),
        act: `${orMissing(data.actName)} № ${orMissing(data.actNumber)} от дата: ${formatTerminationInfoDate(data.actDate)}`,
        legalBasis: getLegalBasisText(data),
        objectAcceptanceDate: formatTerminationInfoDate(
            data.objectAcceptanceDate,
        ),
        handoverProtocol: `№ ${orMissing(data.handoverProtocolNumber)} от дата: ${formatTerminationInfoDate(data.handoverProtocolDate)}`,
        additionalInformation: data.additionalInformation?.trim()
            ? data.additionalInformation.trim()
            : null,
        signatureTitle: formatSignatureTitle(concedentName),
        signatoryName: orMissing(data.signatoryName),
    };
}
