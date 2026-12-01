import "server-only";

import { tz } from "@date-fns/tz";
import { format } from "date-fns";

import { registryTimeZone } from "@/building-blocks/application/format";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import {
    municipalities,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import type {
    PublicationFormAnswerValue,
    PublicationFormBindingResolver,
} from "@/building-blocks/publication-forms-shared";
import { getConcedentOrganizationNameAndType } from "@/modules/core/contract";
import {
    getProcedureAwardNoticeSource,
    ProcedureType,
} from "@/modules/procedures/contract";
import type {
    Concession,
    ConcessionService,
} from "../../concession/domain/concession";
import {
    ConcessionConstructionSubType,
    ConcessionServicesSubType,
} from "../../concession/domain/concession-subject-sub-type";
import { ConcessionSubjectType } from "../../concession/domain/concession-subject-type";
import { concessionReadOnlyRepository } from "../../concession/infrastructure/concession-read-only-repository";
import type { ConcessionAmendmentSourceView } from "../../concession/infrastructure/models/concession-read-models";
import { concessionPublicationReadOnlyRepository } from "../infrastructure/concession-publication-read-only-repository";
import { getPublishedConcessionFormAnswersHistory } from "./get-published-concession-form-answers-history/get-published-concession-form-answers-history";
import {
    resolveZuchkPreviousPublicationValues,
    toZuchkPreviousPublicationSourceValues,
    zuchkPreviousPublicationFormKeys,
    zuchkPreviousPublicationSourceIds,
} from "./zuchk-previous-publication-values";

// Only a works or services concession has an eForms contract nature; the
// special-law subjects reach the Bulgarian forms, which do not ask for one.
const contractNatureCodes: Partial<Record<ConcessionSubjectType, string>> = {
    [ConcessionSubjectType.Construction]: "works",
    [ConcessionSubjectType.Services]: "services",
};

// The Bulgarian ЗК notice asks the same question in its own vocabulary: a
// concession for works or a concession for services. Only those two reach it —
// the notice is ЗК-only and a ЗК concession's subject comes from its procedure,
// which classifies nothing else — so the remaining five subjects answer as
// unset rather than as a subject the form has no option for. An open migrated
// ЗК concession may keep a legacy subject, which the notice offers as its own
// option and publishes unchanged (docs/adr/migration/migration-0002-legacy-data-migration.md).
const concessionSubjectTypeCodes: Partial<
    Record<ConcessionSubjectType, string>
> = {
    [ConcessionSubjectType.Construction]: "construction",
    [ConcessionSubjectType.Services]: "services",
    [ConcessionSubjectType.LegacyUseZk2018]: "legacyUseZk2018",
    [ConcessionSubjectType.LegacyConstructionZk2006]:
        "legacyConstructionZk2006",
    [ConcessionSubjectType.LegacyServicesZk2006]: "legacyServicesZk2006",
    [ConcessionSubjectType.LegacySpecialUseStatePropertyZk1995]:
        "legacySpecialUseStatePropertyZk1995",
    [ConcessionSubjectType.LegacySpecialUseMunicipalPropertyZos]:
        "legacySpecialUseMunicipalPropertyZos",
};

// The subject as the amendment notice offers it: the register's own seven kinds
// rather than a form-specific list, so there is no mapping layer where the notice
// and the register could disagree about what a concession is. `satisfies` is what
// makes it exhaustive — a new subject kind cannot be added without answering what
// it publishes as (docs/adr/0013-concession-amendment-publication-forms.md).
export const concessionSubjectKindCodes = {
    [ConcessionSubjectType.Construction]: "construction",
    [ConcessionSubjectType.Services]: "services",
    [ConcessionSubjectType.Use]: "use",
    [ConcessionSubjectType.MineralWater]: "mineralWater",
    [ConcessionSubjectType.SeaBeach]: "seaBeach",
    [ConcessionSubjectType.UndergroundResources]: "undergroundResources",
    [ConcessionSubjectType.NaturalResources]: "naturalResources",
    [ConcessionSubjectType.LegacyUseZk2018]: "legacyUseZk2018",
    [ConcessionSubjectType.LegacyConstructionZk2006]:
        "legacyConstructionZk2006",
    [ConcessionSubjectType.LegacyServicesZk2006]: "legacyServicesZk2006",
    [ConcessionSubjectType.LegacySpecialUseStatePropertyZk1995]:
        "legacySpecialUseStatePropertyZk1995",
    [ConcessionSubjectType.LegacySpecialUseMunicipalPropertyZos]:
        "legacySpecialUseMunicipalPropertyZos",
} satisfies Record<ConcessionSubjectType, string>;

// What a special-law notice prints where the ЗК one offers a two-option radio:
// the subject the law itself fixes, written out. Complete over all seven subject
// types rather than a per-law special case, so adding a subject type fails at
// compile time instead of publishing an empty subject; the ЗПБ and ЗВ notices
// will bind the same source. Notice answer values rather than interface copy, so
// raw Bulgarian strings (docs/localization.md, "Exceptions").
const concessionSubjectTypeNames: Record<ConcessionSubjectType, string> = {
    [ConcessionSubjectType.Construction]: "строителство",
    [ConcessionSubjectType.Services]: "услуги",
    [ConcessionSubjectType.Use]: "ползване",
    [ConcessionSubjectType.MineralWater]: "добив на минерална вода",
    [ConcessionSubjectType.SeaBeach]:
        "услуги по управление, експлоатация и поддържане на морски плаж (със CPV код 92332000-7 „Услуги по експлоатация на плажове“)",
    [ConcessionSubjectType.UndergroundResources]:
        "добив на подземни богатства по чл. 2, ал. 1 от Закона за подземните богатства",
    [ConcessionSubjectType.NaturalResources]: "природни богатства",
    // Legacy subjects are ЗК only and never reach a special-law notice.
    [ConcessionSubjectType.LegacyUseZk2018]: "",
    [ConcessionSubjectType.LegacyConstructionZk2006]: "",
    [ConcessionSubjectType.LegacyServicesZk2006]: "",
    [ConcessionSubjectType.LegacySpecialUseStatePropertyZk1995]: "",
    [ConcessionSubjectType.LegacySpecialUseMunicipalPropertyZos]: "",
};

// The one procedure type ЗУЧК admits, and the reason a per-law constant lives in
// a resolver shared by five forms: the register models no ЗУЧК procedure at all,
// so no producer could answer this and no `procedure.*` id applies. The
// alternative — a visible `presetValue` on the notice — is neither locked nor
// stored, so it would render as an empty statutory field the officer can retype.
const zuchkProcedureTypeName = "Открита процедура";

// Reproduced from the procedure's own resolver rather than shared: the two
// resolvers answer disjoint source-id sets by design. SocialSpecific maps to ""
// because no `procurement-procedure-type` code says "a procedure of the
// concedent's own design", and BT-105 is optional on the light-regime award
// notice (subtype 35) the concession takes, as it is on the standard one
// (docs/adr/0032-zk-light-regime-social-services-notices.md).
const procedureTypeCodes: Record<ProcedureType, string> = {
    [ProcedureType.Open]: "open",
    [ProcedureType.CompetitiveNegotiation]: "neg-w-call",
    [ProcedureType.CompetitiveDialogue]: "comp-dial",
    [ProcedureType.SocialSpecific]: "",
};

// What the Bulgarian notice prints where the TED one sends a codelist entry. It
// is a separate source id rather than a rendering of `procedure.procedureTypeCode`
// for two reasons: that code is TED's own vocabulary, which a national notice must
// not publish, and it is empty for the light regime, which would leave this form's
// mandatory field unanswerable. Notice answer values rather than interface copy,
// so raw Bulgarian strings (docs/localization.md, "Exceptions"); the wording is
// `str_procedures_basic_data_procedure_types_*`.
// What a concession awarded under Приложение № 4 answers for the procedure its
// TED award notice asks about. eForms calls a direct award a negotiated
// procedure without prior publication (BT-105 `neg-wo-call`), and there is no
// concession notice for OPP-090 to cite, so that binding omits itself. The
// justification — BT-136 and BT-135 — is the officer's to enter in the notice
// (docs/adr/0023-zk-annex4-exception-concessions.md).
const directAwardProcedureValues: Readonly<
    Record<
        (typeof procedureAwardNoticeSourceIds)[number],
        PublicationFormAnswerValue
    >
> = {
    "procedure.procedureTypeCode": "neg-wo-call",
    "procedure.procedureTypeName": "Договаряне без предварително обявление",
    "procedure.awardCriteriaNames": [],
    "procedure.awardCriteriaWeights": [],
    "procedure.previousNoticeIdentifier": "",
    "procedure.previousNoticePublicationNumber": "",
};

const procedureTypeNames: Record<ProcedureType, string> = {
    [ProcedureType.Open]: "Открита процедура",
    [ProcedureType.CompetitiveNegotiation]:
        "Състезателна процедура с договаряне",
    [ProcedureType.CompetitiveDialogue]: "Състезателен диалог",
    [ProcedureType.SocialSpecific]:
        "Процедура по чл. 52, ал. 3 от Закона за концесиите – само за концесия за социални и други специфични услуги",
};

// bgp001's grantor vocabulary, which the Bulgarian award notices reuse: the
// grantor is named by office rather than by the kind of authority it is, with a
// joint option for a concession held under a joint concession agreement.
const grantorTypeCodes: Record<ConcedentType, string> = {
    [ConcedentType.State]: "minister",
    [ConcedentType.Municipal]: "mayor",
};

const jointGrantorTypeCode = "jointConcessionAuthority";

// Notice answer values rather than interface copy, so raw Bulgarian strings
// (docs/localization.md, "Exceptions").
const jointAuthorityTypeNames: Record<ConcedentType, string> = {
    [ConcedentType.State]: "Министър",
    [ConcedentType.Municipal]: "Кмет на община",
};

// The ЗВ Формуляр's grantor block, derived from the creating concedent
// organization's type so the officer cannot state a grantor that contradicts
// the organization that owns the lot. The ownership type binds from the same
// fact, which is what makes the two answers agree by construction
// (docs/adr/forms/zv-open-concession-lot.md §1, §2.2).
const zvGrantorCodes: Record<ConcedentType, string> = {
    [ConcedentType.State]: "councilOfMinisters",
    [ConcedentType.Municipal]: "municipalCouncil",
};

const zvOwnershipTypeCodes: Record<ConcedentType, string> = {
    [ConcedentType.State]: "exclusiveStateProperty",
    [ConcedentType.Municipal]: "publicMunicipalProperty",
};

// Notice answer values rather than interface copy, so raw Bulgarian strings
// (docs/localization.md, "Exceptions"). A municipal concedent answers with the
// concession's own concedent name — it already names the authority as the
// mayor («Кмет на община …»), so composing a title around it would only
// duplicate the words the name carries. Под ЗВ the state organ is fixed by
// statute, so the constant answers regardless of which ministry owns the lot.
const zvStateContractSigningAuthorityTitle =
    "Министърът на околната среда и водите";

function toZvContractSigningAuthorityTitle(
    concedentType: ConcedentType | null,
    concedentName: string,
): string {
    if (concedentType === null) {
        return "";
    }

    return concedentType === ConcedentType.State
        ? zvStateContractSigningAuthorityTitle
        : concedentName;
}

// The facts only the procedure holds. A special-law concession has no procedure,
// so this set is resolved lazily and its resolution is skipped entirely unless a
// form actually declares one of these ids. A concession under Приложение № 4 has
// none either, yet its TED award notice declares them, so it answers them as a
// direct award (see `directAwardProcedureValues`).
export const procedureAwardNoticeSourceIds = [
    "procedure.procedureTypeCode",
    "procedure.procedureTypeName",
    "procedure.awardCriteriaNames",
    "procedure.awardCriteriaWeights",
    "procedure.previousNoticeIdentifier",
    "procedure.previousNoticePublicationNumber",
] as const;

// Source ids that read the concession but keep a `procedure.*` name, because
// `definitions/zk-award-notice/v1.json` is frozen and names them: the facts moved
// onto the register, and re-versioning a legal form to rename a variable would
// establish that a frozen definition may be edited when the edit looks harmless.
// A source id is a name shared between one definition and one resolver, never a
// contract (docs/adr/0013-concession-amendment-publication-forms.md).
const legacyProcedureSourceIds = [
    "procedure.estimatedValueEur",
    "procedure.awardDecisionNumber",
    "procedure.awardDecisionDate",
] as const;

// The ids that read each concedent's type off its profile. The names are the
// concession's own snapshot (ADR 0038); the ЗВ signing authority sits here only
// because a state concedent answers with a constant.
export const concedentSourceIds = [
    "concedent.grantorTypeCode",
    "concedent.jointAuthorityTypes",
    "concedent.zvGrantorCode",
    "concession.zvContractSigningAuthorityTitle",
    "concedent.zvOwnershipTypeCode",
] as const;

const concessionSourceIds = [
    "concession.concessionName",
    "concession.concedentName",
    // The primary concedent followed by its partners in the agreement's order;
    // empty for a concession that is not joint.
    "concession.jointAuthorityNames",
    "concession.isMigratedCode",
    // The law verbatim, for a form that gates whole sections on it through a
    // hidden bound node (docs/adr/0026-concession-execution-info-forms.md).
    "concession.lawCode",
    "concession.concessionSubjectTypeCode",
    "concession.concessionSubjectTypeName",
    "concession.zuchkProcedureTypeName",
    "concession.constructionSubTypeNewBuild",
    "concession.constructionSubTypeReconstruction",
    "concession.constructionSubTypeMaintenance",
    "concession.constructionSubTypeServices101",
    "concession.constructionSubTypeSocialAnnex3",
    "concession.constructionSubTypeBusiness",
    "concession.servicesSubTypeConstruction723",
    "concession.servicesSubTypeSocialAnnex3",
    "concession.servicesSubTypeBusiness",
    "concession.concessionSubjectKindCode",
    "concession.subjectShortDescription",
    "concession.objectShortDescription",
    "concession.concessionTerritory",
    "concession.lotDescription",
    "concession.contractNature",
    "concession.publicationNumber",
    "concession.placeSettlementNames",
    "concession.placeNutsCodes",
    // The same sites' NUTS codes for the TED award notice, whose codelist takes
    // level 3 alone: a coarser register code answers blank for its row, which
    // the notice's omit-when-empty binding leaves to the author.
    "concession.placeNutsLvl3Codes",
    // The historical names the ЗК award notice binds, and the only ids through
    // which any form asks for the primary site by name: the TED notices bind the
    // whole site list, and eForms models
    // a place as a town and a NUTS code with no municipality between them.
    "concession.objectNutsCode",
    "concession.objectSettlementName",
    "concession.objectMunicipalityName",
    // The same sites as nomenclature labels, which is what the Приложение № 4
    // Формуляр's read-only location group renders — its columns are plain
    // text, not comboboxes, so the ids would surface as uuids.
    "concession.placeMunicipalityNames",
    "concession.geoLat",
    "concession.geoLng",
    "concession.awardDecisionNumber",
    "concession.awardDecisionDate",
    "concession.mainCpvCode",
    "concession.additionalCpvCodes",
    "concession.estimatedValueEur",
    "concession.worksVolume",
    // The two keyed collections as the award notices ask for them. The ЗК notice
    // carries a repeatable services table, so its columns are index-aligned
    // arrays; the ЗУЧК notice asks for the services and the ЗК one for the
    // economic activities as a single free text, so those two are the rows
    // written out one per line. A collection is bound in whichever shape the
    // notice offers, because the alternative is the register holding the rows and
    // the officer retyping them.
    "concession.serviceNames",
    "concession.servicePrices",
    "concession.economicActivitiesDescription",
    "concession.investmentProgramAmountEur",
    "concession.minimumConcessionRemunerationEur",
    "concession.concessionPaymentsEur",
    "concession.euFundedProjectCode",
    "concession.euFundedCode",
    "concession.euProjectInformation",
    "concession.concessionaireName",
    "concession.concessionaireRegistrationData",
    "concession.concessionaireNationality",
    "concession.concessionaireIsGroupCode",
    "concession.concessionaireGroupMemberNames",
    "concession.concessionaireGroupMemberRegistrationData",
    "concession.concessionaireGroupRepresentative",
    "concession.contractValueEur",
    "concession.contractSignedOn",
    "concession.contractStartsOn",
    "concession.contractDurationMonths",
    "concession.procedurePublicationNumber",
    // The threshold as the Приложение № 4 Формуляр states it, and the TED answer
    // that follows from it alone, plus the contract's derived end date
    // (docs/adr/0023-zk-annex4-exception-concessions.md).
    "concession.euThresholdCode",
    "concession.tedAwardNoticeRequiredCode",
    "concession.contractEndsOn",
] as const;

// The pre-amendment value of every field a §7 section reports as «било». Read
// through the amendment's own back-reference to its original, which is the same
// hop `procedure.*` already takes.
const originalConcessionScalarSourceIds = [
    "original.contractValueEur",
    "original.contractDurationMonths",
    "original.mainCpvCode",
    "original.worksVolume",
    "original.investmentProgramAmountEur",
    "original.minimumConcessionRemunerationEur",
    "original.concessionPaymentsEur",
    "original.concessionaireName",
    "original.concessionaireRegistrationData",
    "original.concessionaireNationality",
] as const;

const originalConcessionListSourceIds = [
    "original.additionalCpvCodes",
] as const;

const originalConcessionSourceIds = [
    ...originalConcessionScalarSourceIds,
    ...originalConcessionListSourceIds,
] as const;

// What the amendment changed, computed rather than asked: the §6.3 toggles that
// gate each §7 section, the §6.1 first-or-subsequent classification, and the
// row-wise «било» → «става» tables for the two keyed collections. Deriving the
// toggles is what makes it impossible for the register to publish "the value was
// not changed" over a value it changed.
//
// Every paired list is built from one traversal, so the previous and the new
// column of a row always carry the same index. That matters because bound
// repeatable columns are filled positionally and blank items are dropped, so a
// misaligned pair would publish one row's «било» against another's «става».
const amendmentChangeScalarSourceIds = [
    "amendmentChange.sequenceTypeCode",
    "amendmentChange.concessionValue",
    "amendmentChange.concessionDuration",
    "amendmentChange.works",
    "amendmentChange.services",
    "amendmentChange.servicesReplacement",
    "amendmentChange.existingServicesChange",
    "amendmentChange.economicActivities",
    "amendmentChange.investmentProgram",
    "amendmentChange.minimumRemuneration",
    "amendmentChange.concessionPayments",
    "amendmentChange.concessionaire",
] as const;

const amendmentChangeListSourceIds = [
    "amendmentChange.removedServiceNames",
    "amendmentChange.removedServiceCpvCodes",
    "amendmentChange.removedServicePrices",
    "amendmentChange.addedServiceNames",
    "amendmentChange.addedServiceCpvCodes",
    "amendmentChange.addedServicePrices",
    "amendmentChange.changedServicePreviousNames",
    "amendmentChange.changedServicePreviousCpvCodes",
    "amendmentChange.changedServicePreviousPrices",
    "amendmentChange.changedServiceNewNames",
    "amendmentChange.changedServiceNewCpvCodes",
    "amendmentChange.changedServiceNewPrices",
    "amendmentChange.removedEconomicActivities",
    "amendmentChange.addedEconomicActivities",
    "amendmentChange.changedEconomicActivitiesPrevious",
    "amendmentChange.changedEconomicActivitiesNew",
] as const;

const amendmentChangeSourceIds = [
    ...amendmentChangeScalarSourceIds,
    ...amendmentChangeListSourceIds,
] as const;

// Under ЗУЧК the amendment notice is the record: the identification of the
// concession, what becomes, which sections changed and how the services and
// activities changed are the author's to state, since the concession's basic
// data no longer holds them. The identification starts from what the previous
// notices stated, seeded once when the notice is created, so the amendment can
// still correct it. Only the sequence stays bound, as it counts published
// notices rather than reading basic data
// (docs/adr/0037-special-law-concession-basic-data-reduction.md).
const zuchkAmendmentNoticeUnboundSourceIds: ReadonlySet<string> = new Set([
    "concession.awardDecisionNumber",
    "concession.awardDecisionDate",
    "concession.subjectShortDescription",
    "concession.euFundedProjectCode",
    "concession.euProjectInformation",
    "concession.contractValueEur",
    "concession.contractDurationMonths",
    "concession.mainCpvCode",
    "concession.additionalCpvCodes",
    "concession.worksVolume",
    "concession.investmentProgramAmountEur",
    "concession.minimumConcessionRemunerationEur",
    "concession.concessionPaymentsEur",
    "concession.concessionaireName",
    "concession.concessionaireRegistrationData",
    "concession.concessionaireNationality",
    "concession.objectNutsCode",
    ...amendmentChangeSourceIds.filter(
        (sourceId) => sourceId !== "amendmentChange.sequenceTypeCode",
    ),
]);

// A ЗУЧК concession that is not an amendment copy holds only published
// amendment notices, which keep the answers they were published with.
const zuchkPublishedAmendmentNoticeUnboundSourceIds: ReadonlySet<string> =
    new Set([
        ...zuchkAmendmentNoticeUnboundSourceIds,
        ...zuchkPreviousPublicationSourceIds,
    ]);

function zuchkResolverContext(
    concession: Concession,
): Pick<
    PublicationFormBindingResolver,
    "unboundSourceIds" | "blankTolerantSourceIds"
> {
    if (concession.law !== ConcessionLaw.Zuchk) {
        return {};
    }

    return concession.isAmendment
        ? {
              unboundSourceIds: zuchkAmendmentNoticeUnboundSourceIds,
              blankTolerantSourceIds: zuchkPreviousPublicationSourceIds,
          }
        : { unboundSourceIds: zuchkPublishedAmendmentNoticeUnboundSourceIds };
}

function toIsoDate(value: Date | null): string {
    return value
        ? format(value, "yyyy-MM-dd", { in: tz(registryTimeZone) })
        : "";
}

function toNumberText(value: number | null): string {
    return value != null ? String(value) : "";
}

// The register stores the settlement and the municipality as nomenclature ids; a
// notice needs their names. An id outside the nomenclature yields "" rather than
// the raw id, so a notice never publishes a uuid as a place name.
function toSettlementName(settlementId: string | null): string {
    return settlementId ? (settlements.getById(settlementId)?.name ?? "") : "";
}

function toMunicipalityName(municipalityId: string | null): string {
    return municipalityId
        ? (municipalities.getById(municipalityId)?.name ?? "")
        : "";
}

// A keyed collection written into the one free-text field a notice offers for it.
// Newline-separated rather than joined with a separator of its own, because a row
// is a sentence the author wrote and any inline separator could occur inside one.
function toLineList(items: readonly string[]): string {
    return items.join("\n");
}

// A checkbox answer, which the evaluator reads as the literal "true" or "false".
// A bound checkbox is always answered one way or the other: the register knows
// whether the sub-type applies, so leaving it blank would render as "not yet
// answered" for a fact that is.
function toCheckboxValue(isChecked: boolean): string {
    return isChecked ? "true" : "false";
}

// The yes/no radios the Bulgarian forms use for a boolean the register holds.
// Unset stays unanswered rather than becoming "no": the notice must not assert
// that a concessionaire is not a group when the register has never been told.
function toYesNoValue(value: boolean | null): string {
    if (value === null) {
        return "";
    }

    return value ? "yes" : "no";
}

// The same fact in BT-60's own vocabulary, the eForms `eu-funded` codelist,
// mirroring the procedure resolver's pair of euFundedCode and
// euFundedProjectCode. Unset stays unanswered for the reason above.
function toEuFundedCode(value: boolean | null): string {
    if (value === null) {
        return "";
    }

    return value ? "eu-funds" : "no-eu-funds";
}

// The lot describes what is being conceded, which the register splits across the
// subject and the object; the notice carries them as one description, as the
// procedure's own notice does.
// The threshold is null exactly under the special laws, whose forms declare
// neither source, so null answers empty.
function toThresholdValue(
    isAboveEuropeanThreshold: boolean | null,
    aboveValue: string,
    belowValue: string,
): string {
    if (isAboveEuropeanThreshold === null) {
        return "";
    }

    return isAboveEuropeanThreshold ? aboveValue : belowValue;
}

function toLotDescription(concession: Concession): string {
    return [
        concession.subjectShortDescription,
        concession.objectShortDescription,
    ]
        .filter((part): part is string => part != null && part.trim() !== "")
        .join("\n\n");
}

// One resolver for all five concession award notices. `concession.*` comes from
// the entity the caller already holds, so no repository round trip; `procedure.*`
// and `concedent.*` are read only when a form declares one of their ids, and are
// re-resolved on every load, save and submit rather than synced, so a renamed
// authority or a corrected procedure reaches an unpublished notice with no
// staleness window.
export function createConcessionBindingResolver(
    concession: Concession,
): PublicationFormBindingResolver {
    const constructionSubTypes = new Set(concession.constructionSubTypes);
    const servicesSubTypes = new Set(concession.servicesSubTypes);
    const groupMembers = concession.concessionaireGroupMembers ?? [];
    const primarySite = concession.placesOfPerformance[0];
    // Null only on a draft under Приложение № 4 whose subject is not chosen
    // yet; every subject-derived source answers empty for it, as it already
    // does for a subject it does not map.
    const subjectType = concession.concessionSubjectType;

    const bySource: Record<
        (typeof concessionSourceIds)[number],
        PublicationFormAnswerValue
    > = {
        "concession.concessionName": concession.concessionName,
        "concession.concedentName": concession.concedentName,
        "concession.jointAuthorityNames": concession.isJointConcession
            ? [
                  concession.concedentName,
                  ...concession.jointConcedents.map(
                      (jointConcedent) => jointConcedent.concedentName,
                  ),
              ]
            : [],
        "concession.isMigratedCode": toYesNoValue(concession.isMigrated),
        "concession.lawCode": concession.law,
        "concession.concessionSubjectTypeCode":
            subjectType !== null
                ? (concessionSubjectTypeCodes[subjectType] ?? "")
                : "",
        "concession.concessionSubjectTypeName":
            subjectType !== null ? concessionSubjectTypeNames[subjectType] : "",
        "concession.concessionSubjectKindCode":
            subjectType !== null ? concessionSubjectKindCodes[subjectType] : "",
        "concession.zuchkProcedureTypeName": zuchkProcedureTypeName,
        "concession.constructionSubTypeNewBuild": toCheckboxValue(
            constructionSubTypes.has(ConcessionConstructionSubType.NewBuild),
        ),
        "concession.constructionSubTypeReconstruction": toCheckboxValue(
            constructionSubTypes.has(
                ConcessionConstructionSubType.Reconstruction,
            ),
        ),
        "concession.constructionSubTypeMaintenance": toCheckboxValue(
            constructionSubTypes.has(ConcessionConstructionSubType.Maintenance),
        ),
        "concession.constructionSubTypeServices101": toCheckboxValue(
            constructionSubTypes.has(ConcessionConstructionSubType.Services101),
        ),
        "concession.constructionSubTypeSocialAnnex3": toCheckboxValue(
            constructionSubTypes.has(
                ConcessionConstructionSubType.SocialAnnex3,
            ),
        ),
        "concession.constructionSubTypeBusiness": toCheckboxValue(
            constructionSubTypes.has(ConcessionConstructionSubType.Business),
        ),
        "concession.servicesSubTypeConstruction723": toCheckboxValue(
            servicesSubTypes.has(ConcessionServicesSubType.Construction723),
        ),
        "concession.servicesSubTypeSocialAnnex3": toCheckboxValue(
            servicesSubTypes.has(ConcessionServicesSubType.SocialAnnex3),
        ),
        "concession.servicesSubTypeBusiness": toCheckboxValue(
            servicesSubTypes.has(ConcessionServicesSubType.Business),
        ),
        "concession.subjectShortDescription":
            concession.subjectShortDescription ?? "",
        "concession.objectShortDescription":
            concession.objectShortDescription ?? "",
        "concession.concessionTerritory": concession.concessionTerritory ?? "",
        "concession.lotDescription": toLotDescription(concession),
        "concession.contractNature":
            subjectType !== null
                ? (contractNatureCodes[subjectType] ?? "")
                : "",
        "concession.publicationNumber": concession.publicationNumber ?? "",
        "concession.placeSettlementNames": concession.placesOfPerformance.map(
            (place) => toSettlementName(place.settlement),
        ),
        "concession.placeNutsCodes": concession.placesOfPerformance.map(
            (place) => place.nutsCode,
        ),
        "concession.placeNutsLvl3Codes": concession.placesOfPerformance.map(
            (place) =>
                nutsCodes.has(place.nutsCode) &&
                nutsCodes.isLevel3(place.nutsCode)
                    ? place.nutsCode
                    : "",
        ),
        "concession.objectNutsCode": primarySite?.nutsCode ?? "",
        "concession.objectSettlementName": toSettlementName(
            primarySite?.settlement ?? null,
        ),
        "concession.objectMunicipalityName": toMunicipalityName(
            primarySite?.municipality ?? null,
        ),
        "concession.placeMunicipalityNames": concession.placesOfPerformance.map(
            (place) => toMunicipalityName(place.municipality),
        ),
        "concession.geoLat": toNumberText(concession.geoLat),
        "concession.geoLng": toNumberText(concession.geoLng),
        "concession.concessionaireName": concession.concessionaireName ?? "",
        "concession.concessionaireRegistrationData":
            concession.concessionaireRegistrationData ?? "",
        "concession.concessionaireNationality":
            concession.concessionaireNationality ?? "",
        "concession.concessionaireIsGroupCode": toYesNoValue(
            concession.concessionaireIsGroup,
        ),
        "concession.concessionaireGroupMemberNames": groupMembers.map(
            (member) => member.name,
        ),
        "concession.concessionaireGroupMemberRegistrationData":
            groupMembers.map((member) => member.registrationData),
        "concession.concessionaireGroupRepresentative":
            concession.concessionaireGroupRepresentative ?? "",
        "concession.contractValueEur": toNumberText(
            concession.contractValueEur,
        ),
        "concession.contractSignedOn": toIsoDate(concession.contractSignedOn),
        "concession.contractStartsOn": toIsoDate(concession.contractStartsOn),
        "concession.contractDurationMonths": toNumberText(
            concession.contractDurationMonths,
        ),
        "concession.procedurePublicationNumber":
            concession.procedurePublicationNumber ?? "",
        "concession.euThresholdCode": toThresholdValue(
            concession.isAboveEuropeanThreshold,
            "aboveEuThreshold",
            "belowEuThreshold",
        ),
        "concession.tedAwardNoticeRequiredCode": toThresholdValue(
            concession.isAboveEuropeanThreshold,
            "yes",
            "no",
        ),
        "concession.contractEndsOn": toIsoDate(concession.contractEndsOn),
        "concession.awardDecisionNumber": concession.awardDecisionNumber ?? "",
        "concession.awardDecisionDate": toIsoDate(concession.awardDecisionDate),
        "concession.mainCpvCode": concession.mainCpvCode ?? "",
        "concession.additionalCpvCodes": [...concession.additionalCpvCodes],
        "concession.estimatedValueEur": toNumberText(
            concession.estimatedValueEur,
        ),
        "concession.worksVolume": concession.worksVolume ?? "",
        "concession.serviceNames": concession.services.map(
            (service) => service.name,
        ),
        "concession.servicePrices": concession.services.map((service) =>
            String(service.priceEur),
        ),
        "concession.economicActivitiesDescription": toLineList(
            concession.economicActivities.map(
                (activity) => activity.description,
            ),
        ),
        "concession.investmentProgramAmountEur": toNumberText(
            concession.investmentProgramAmountEur,
        ),
        "concession.minimumConcessionRemunerationEur": toNumberText(
            concession.minimumConcessionRemunerationEur,
        ),
        "concession.concessionPaymentsEur": toNumberText(
            concession.concessionPaymentsEur,
        ),
        "concession.euFundedProjectCode": toYesNoValue(
            concession.euFundedProject,
        ),
        "concession.euFundedCode": toEuFundedCode(concession.euFundedProject),
        "concession.euProjectInformation":
            concession.euProjectInformation ?? "",
    };

    // The three ids the ЗК award notice's frozen definition still names, resolved
    // from the concession columns the facts moved onto.
    const byLegacyProcedureSource: Record<
        (typeof legacyProcedureSourceIds)[number],
        PublicationFormAnswerValue
    > = {
        "procedure.estimatedValueEur": toNumberText(
            concession.estimatedValueEur,
        ),
        "procedure.awardDecisionNumber": concession.awardDecisionNumber ?? "",
        "procedure.awardDecisionDate": toIsoDate(concession.awardDecisionDate),
    };

    // Strictly the fields the concession has no column for, so every notice
    // field has exactly one source. A special-law concession has no procedure
    // and answers the whole set as empty rather than failing: its forms declare
    // none of these ids. A concession under Приложение № 4 has no procedure
    // either, but its TED notice declares them, and an empty bound answer would
    // be locked empty — so it answers them as the direct award it is.
    //
    // An amendment carries no procedureId of its own, so it reads its original's:
    // one hop, and the same hop a ЗК amendment notice needs anyway to chain off
    // the previous publication (docs/adr/0012-concession-amendments.md).
    const resolveProcedureValues = async (): Promise<
        Record<string, PublicationFormAnswerValue>
    > => {
        if (concession.isAnnex4Exception) {
            return directAwardProcedureValues;
        }

        const procedureId = await resolveEffectiveProcedureId(concession);
        const source =
            procedureId === null
                ? null
                : await getProcedureAwardNoticeSource(procedureId);
        const awardCriteria = source?.awardCriteria ?? [];
        const procedureType = source?.procedureType ?? null;

        return {
            "procedure.procedureTypeCode":
                procedureType !== null ? procedureTypeCodes[procedureType] : "",
            "procedure.procedureTypeName":
                procedureType !== null ? procedureTypeNames[procedureType] : "",
            "procedure.awardCriteriaNames": awardCriteria.map(
                (criterion) => criterion.criterionName,
            ),
            "procedure.awardCriteriaWeights": awardCriteria.map((criterion) =>
                String(criterion.relativeWeight),
            ),
            "procedure.previousNoticeIdentifier":
                source?.previousNoticeIdentifier ?? "",
            "procedure.previousNoticePublicationNumber":
                source?.previousNoticePublicationNumber ?? "",
        };
    };

    // The concedents' types behind the grantor block, read off their profiles.
    const resolveConcedentValues = async (): Promise<
        Record<string, PublicationFormAnswerValue>
    > => {
        const [primary, ...jointConcedents] = await Promise.all(
            [
                concession.concedentOrganizationId,
                ...concession.jointConcedentOrganizationIds,
            ].map((organizationId) =>
                getConcedentOrganizationNameAndType(organizationId),
            ),
        );

        // The ЗВ ids always answer from the primary concedent: a special-law
        // concession has no joint concedent (`Concession.create` forbids it),
        // so the joint case cannot occur for the one form that declares them.
        const zvValues = {
            "concedent.zvGrantorCode":
                primary === null ? "" : zvGrantorCodes[primary.concedentType],
            "concession.zvContractSigningAuthorityTitle":
                toZvContractSigningAuthorityTitle(
                    primary?.concedentType ?? null,
                    concession.concedentName,
                ),
            "concedent.zvOwnershipTypeCode":
                primary === null
                    ? ""
                    : zvOwnershipTypeCodes[primary.concedentType],
        };

        if (!concession.isJointConcession) {
            return {
                "concedent.grantorTypeCode":
                    primary === null
                        ? ""
                        : grantorTypeCodes[primary.concedentType],
                "concedent.jointAuthorityTypes": [],
                ...zvValues,
            };
        }

        const authorities = [primary, ...jointConcedents].filter(
            (authority) => authority !== null,
        );

        return {
            "concedent.grantorTypeCode": jointGrantorTypeCode,
            "concedent.jointAuthorityTypes": authorities.map(
                (authority) => jointAuthorityTypeNames[authority.concedentType],
            ),
            ...zvValues,
        };
    };

    // The amendment's «било» side and the diff over it. A concession that is not
    // an amendment answers the whole set as empty rather than failing: only the
    // amendment notice declares these ids, and it only ever belongs to one.
    const resolveAmendmentValues = async (): Promise<
        Record<string, PublicationFormAnswerValue>
    > => {
        const originalId = concession.amendmentOfConcessionId;

        if (originalId === null) {
            return emptyAmendmentValues();
        }

        const [original, publishedNoticeCount] = await Promise.all([
            concessionReadOnlyRepository.findAmendmentSource(originalId),
            concessionPublicationReadOnlyRepository.countPublishedAmendmentNotices(
                originalId,
            ),
        ]);

        if (original === null) {
            return emptyAmendmentValues();
        }

        return {
            ...originalValues(original),
            ...amendmentChangeValues(
                original,
                concession,
                publishedNoticeCount,
            ),
        };
    };

    // The «било» side of a ЗУЧК amendment notice, read off the notices the
    // original already published, which apply-back moved onto it.
    const resolveZuchkPreviousValues = async (): Promise<
        Record<string, PublicationFormAnswerValue>
    > => {
        const originalId = concession.amendmentOfConcessionId;
        const publications =
            originalId === null
                ? []
                : await getPublishedConcessionFormAnswersHistory(
                      originalId,
                      zuchkPreviousPublicationFormKeys,
                  );

        return toZuchkPreviousPublicationSourceValues(
            resolveZuchkPreviousPublicationValues(publications),
        );
    };
    const context = zuchkResolverContext(concession);

    return {
        ...context,
        async resolve(
            sourceIds: readonly string[],
        ): Promise<Record<string, PublicationFormAnswerValue>> {
            const [
                procedureValues,
                concedentValues,
                amendmentValues,
                zuchkPreviousValues,
            ] = await Promise.all([
                procedureAwardNoticeSourceIds.some((sourceId) =>
                    sourceIds.includes(sourceId),
                )
                    ? resolveProcedureValues()
                    : null,
                concedentSourceIds.some((sourceId) =>
                    sourceIds.includes(sourceId),
                )
                    ? resolveConcedentValues()
                    : null,
                [
                    ...originalConcessionSourceIds,
                    ...amendmentChangeSourceIds,
                ].some((sourceId) => sourceIds.includes(sourceId))
                    ? resolveAmendmentValues()
                    : null,
                context.blankTolerantSourceIds !== undefined &&
                sourceIds.some((sourceId) =>
                    context.blankTolerantSourceIds?.has(sourceId),
                )
                    ? resolveZuchkPreviousValues()
                    : null,
            ]);

            const available: Record<string, PublicationFormAnswerValue> = {
                ...bySource,
                ...byLegacyProcedureSource,
                ...procedureValues,
                ...concedentValues,
                ...amendmentValues,
                ...zuchkPreviousValues,
            };

            return pick(available, sourceIds);
        },
    };
}

function originalValues(
    original: ConcessionAmendmentSourceView,
): Record<string, PublicationFormAnswerValue> {
    return {
        "original.contractValueEur": toNumberText(original.contractValueEur),
        "original.contractDurationMonths": toNumberText(
            original.contractDurationMonths,
        ),
        "original.mainCpvCode": original.mainCpvCode ?? "",
        "original.additionalCpvCodes": [...original.additionalCpvCodes],
        "original.worksVolume": original.worksVolume ?? "",
        "original.investmentProgramAmountEur": toNumberText(
            original.investmentProgramAmountEur,
        ),
        "original.minimumConcessionRemunerationEur": toNumberText(
            original.minimumConcessionRemunerationEur,
        ),
        "original.concessionPaymentsEur": toNumberText(
            original.concessionPaymentsEur,
        ),
        "original.concessionaireName": original.concessionaireName ?? "",
        "original.concessionaireRegistrationData":
            original.concessionaireRegistrationData ?? "",
        "original.concessionaireNationality":
            original.concessionaireNationality ?? "",
    };
}

function amendmentChangeValues(
    original: ConcessionAmendmentSourceView,
    amendment: Concession,
    publishedNoticeCount: number,
): Record<string, PublicationFormAnswerValue> {
    const serviceDiff = diffKeyedRows(
        original.services,
        amendment.services,
        isSameService,
    );
    const activityDiff = diffKeyedRows(
        original.economicActivities,
        amendment.economicActivities,
        (left, right) => left.description === right.description,
    );

    return {
        "amendmentChange.sequenceTypeCode":
            publishedNoticeCount === 0 ? "first" : "subsequent",
        "amendmentChange.concessionValue": toChangedValue(
            original.contractValueEur !== amendment.contractValueEur,
        ),
        "amendmentChange.concessionDuration": toChangedValue(
            original.contractDurationMonths !==
                amendment.contractDurationMonths,
        ),
        "amendmentChange.works": toChangedValue(
            original.mainCpvCode !== amendment.mainCpvCode ||
                !isSameCodeList(
                    original.additionalCpvCodes,
                    amendment.additionalCpvCodes,
                ) ||
                original.worksVolume !== amendment.worksVolume,
        ),
        "amendmentChange.services": toChangedValue(serviceDiff.hasChange),
        "amendmentChange.servicesReplacement": toChangedValue(
            serviceDiff.removed.length > 0 || serviceDiff.added.length > 0,
        ),
        "amendmentChange.existingServicesChange": toChangedValue(
            serviceDiff.changed.length > 0,
        ),
        "amendmentChange.economicActivities": toChangedValue(
            activityDiff.hasChange,
        ),
        "amendmentChange.investmentProgram": toChangedValue(
            original.investmentProgramAmountEur !==
                amendment.investmentProgramAmountEur,
        ),
        "amendmentChange.minimumRemuneration": toChangedValue(
            original.minimumConcessionRemunerationEur !==
                amendment.minimumConcessionRemunerationEur,
        ),
        "amendmentChange.concessionPayments": toChangedValue(
            original.concessionPaymentsEur !== amendment.concessionPaymentsEur,
        ),
        "amendmentChange.concessionaire": toChangedValue(
            original.concessionaireName !== amendment.concessionaireName ||
                original.concessionaireRegistrationData !==
                    amendment.concessionaireRegistrationData ||
                original.concessionaireNationality !==
                    amendment.concessionaireNationality,
        ),
        "amendmentChange.removedServiceNames": serviceDiff.removed.map(
            (service) => service.name,
        ),
        "amendmentChange.removedServiceCpvCodes": serviceDiff.removed.map(
            (service) => service.cpvCode,
        ),
        "amendmentChange.removedServicePrices": serviceDiff.removed.map(
            (service) => String(service.priceEur),
        ),
        "amendmentChange.addedServiceNames": serviceDiff.added.map(
            (service) => service.name,
        ),
        "amendmentChange.addedServiceCpvCodes": serviceDiff.added.map(
            (service) => service.cpvCode,
        ),
        "amendmentChange.addedServicePrices": serviceDiff.added.map((service) =>
            String(service.priceEur),
        ),
        "amendmentChange.changedServicePreviousNames": serviceDiff.changed.map(
            (pair) => pair.previous.name,
        ),
        "amendmentChange.changedServicePreviousCpvCodes":
            serviceDiff.changed.map((pair) => pair.previous.cpvCode),
        "amendmentChange.changedServicePreviousPrices": serviceDiff.changed.map(
            (pair) => String(pair.previous.priceEur),
        ),
        "amendmentChange.changedServiceNewNames": serviceDiff.changed.map(
            (pair) => pair.next.name,
        ),
        "amendmentChange.changedServiceNewCpvCodes": serviceDiff.changed.map(
            (pair) => pair.next.cpvCode,
        ),
        "amendmentChange.changedServiceNewPrices": serviceDiff.changed.map(
            (pair) => String(pair.next.priceEur),
        ),
        "amendmentChange.removedEconomicActivities": activityDiff.removed.map(
            (activity) => activity.description,
        ),
        "amendmentChange.addedEconomicActivities": activityDiff.added.map(
            (activity) => activity.description,
        ),
        "amendmentChange.changedEconomicActivitiesPrevious":
            activityDiff.changed.map((pair) => pair.previous.description),
        "amendmentChange.changedEconomicActivitiesNew":
            activityDiff.changed.map((pair) => pair.next.description),
    };
}

interface KeyedRowDiff<TRow> {
    readonly removed: readonly TRow[];
    readonly added: readonly TRow[];
    readonly changed: readonly {
        readonly previous: TRow;
        readonly next: TRow;
    }[];
}

// Pairs by the row key the amendment copy carried over rather than by position,
// so inserting or deleting a row shifts no pair. The changed list follows the
// amendment's own order, which is what keeps the «било» and «става» columns of
// one row on the same index.
function diffKeyedRows<TRow extends { readonly key: string }>(
    original: readonly TRow[],
    amendment: readonly TRow[],
    isSame: (left: TRow, right: TRow) => boolean,
): KeyedRowDiff<TRow> & { readonly hasChange: boolean } {
    const originalByKey = new Map(original.map((row) => [row.key, row]));
    const amendmentKeys = new Set(amendment.map((row) => row.key));

    const removed = original.filter((row) => !amendmentKeys.has(row.key));
    const added = amendment.filter((row) => !originalByKey.has(row.key));
    const changed = amendment.flatMap((row) => {
        const previous = originalByKey.get(row.key);

        return previous === undefined || isSame(previous, row)
            ? []
            : [{ previous, next: row }];
    });

    return {
        removed,
        added,
        changed,
        hasChange: removed.length > 0 || added.length > 0 || changed.length > 0,
    };
}

// §6.3.3 covers §7.3 as a whole — the вид of the works, which the CPV
// classification states, as well as their обем. Comparing the volume alone would
// let the notice publish «строителството не е изменено» over a changed CPV code.
function isSameCodeList(
    left: readonly string[],
    right: readonly string[],
): boolean {
    return (
        left.length === right.length &&
        left.every((code, index) => code === right[index])
    );
}

function isSameService(
    left: ConcessionService,
    right: ConcessionService,
): boolean {
    return (
        left.name === right.name &&
        left.cpvCode === right.cpvCode &&
        left.priceEur === right.priceEur
    );
}

// A derived toggle is answered either way rather than left blank: the register
// knows whether the section changed, so "not yet answered" would be a lie about
// a fact it holds.
function toChangedValue(isChanged: boolean): string {
    return isChanged ? "yes" : "no";
}

// A concession with no original — every real concession — answers the amendment
// namespaces as unanswered and empty, so a form that declares one of these ids
// renders blank instead of failing.
function emptyAmendmentValues(): Record<string, PublicationFormAnswerValue> {
    return Object.fromEntries([
        ...originalConcessionScalarSourceIds.map((sourceId) => [sourceId, ""]),
        ...originalConcessionListSourceIds.map((sourceId) => [sourceId, []]),
        ...amendmentChangeScalarSourceIds.map((sourceId) => [sourceId, ""]),
        ...amendmentChangeListSourceIds.map((sourceId) => [sourceId, []]),
    ]);
}

// Same answers, resolved up front instead of on demand. A caller that syncs
// bindings inside a transaction uses this so the two cross-module reads happen
// before the transaction opens rather than holding the connection for them.
export async function preloadConcessionBindingResolver(
    concession: Concession,
): Promise<PublicationFormBindingResolver> {
    const resolved = await createConcessionBindingResolver(concession).resolve([
        ...concessionSourceIds,
        ...legacyProcedureSourceIds,
        ...procedureAwardNoticeSourceIds,
        ...concedentSourceIds,
        ...originalConcessionSourceIds,
        ...amendmentChangeSourceIds,
    ]);

    return {
        ...zuchkResolverContext(concession),
        resolve: (sourceIds) => Promise.resolve(pick(resolved, sourceIds)),
    };
}

// The procedure a concession's notice reads its procedure-only facts from: its
// own on a real concession, its original's on an amendment. Leaving procedureId
// null on an amendment is what keeps every procedureId query free of an amendment
// filter; the cost is this one hop, taken only when a form actually declares a
// `procedure.*` id.
async function resolveEffectiveProcedureId(
    concession: Concession,
): Promise<string | null> {
    if (concession.procedureId !== null) {
        return concession.procedureId;
    }

    const originalId = concession.amendmentOfConcessionId;
    if (originalId === null) {
        return null;
    }

    const original =
        await concessionReadOnlyRepository.findProcedureReference(originalId);

    return original?.procedureId ?? null;
}

function pick(
    available: Record<string, PublicationFormAnswerValue>,
    sourceIds: readonly string[],
): Record<string, PublicationFormAnswerValue> {
    const resolved: Record<string, PublicationFormAnswerValue> = {};
    for (const sourceId of sourceIds) {
        if (Object.hasOwn(available, sourceId)) {
            resolved[sourceId] = available[sourceId];
        }
    }

    return resolved;
}
