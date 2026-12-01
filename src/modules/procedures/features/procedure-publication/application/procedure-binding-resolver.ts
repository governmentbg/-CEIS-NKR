import "server-only";

import { tz } from "@date-fns/tz";
import { format } from "date-fns";

import { registryTimeZone } from "@/building-blocks/application/format";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { nutsCodes, settlements } from "@/building-blocks/domain/nomenclatures";
import {
    eformsTedFormKeyPrefix,
    type PublicationFormAnswerValue,
    type PublicationFormBindingResolver,
} from "@/building-blocks/publication-forms-shared";
import { getConcedentOrganizationNameAndType } from "@/modules/core/contract";
// Imported by file path rather than the opening-decision barrel: that feature's
// document generation depends on this one for the notice it snapshots, and its
// index re-exports that generation, so reading the decision through the index
// would make the file dependency graph cyclic.
import { getOpeningDecisionByProcedureId } from "../../opening-decision/application/get-opening-decision-by-procedure-id/get-opening-decision-by-procedure-id";
import {
    ConcessionSubjectType,
    ConstructionSubType,
    getProcedure,
    getProcedureBatchPublicationNumber,
    type Procedure,
    ProcedureType,
    ServicesSubType,
} from "../../procedure";
// Imported by file path rather than the termination-decision barrel: that
// feature's document generation depends on this one for the notices it cites,
// so reading the decision through its index would make the feature dependency
// graph cyclic.
import { getTerminationDecisionByProcedureId } from "../../termination-decision/application/get-termination-decision-by-procedure-id/get-termination-decision-by-procedure-id";
import { RepeatProcedureConditionType } from "../../termination-decision/domain/repeat-procedure-condition-type";
import { getTerminationLegalBasisText } from "../../termination-decision/domain/termination-legal-basis-text";
import { ProcedurePublicationKind } from "../domain/procedure-publication-kind";
import {
    type PublishedPublicationRecord,
    procedurePublicationReadOnlyRepository,
} from "../infrastructure/procedure-publication-read-only-repository";

const contractNatureCodes: Record<ConcessionSubjectType, string> = {
    [ConcessionSubjectType.Construction]: "works",
    [ConcessionSubjectType.Services]: "services",
    // eForms has no contract nature for a legacy subject, so it prefills
    // nothing (docs/adr/migration/migration-0002-legacy-data-migration.md).
    [ConcessionSubjectType.LegacyUseZk2018]: "",
    [ConcessionSubjectType.LegacyConstructionZk2006]: "",
    [ConcessionSubjectType.LegacyServicesZk2006]: "",
    [ConcessionSubjectType.LegacySpecialUseStatePropertyZk1995]: "",
    [ConcessionSubjectType.LegacySpecialUseMunicipalPropertyZos]: "",
};

const concessionSubjectTypeCodes: Record<ConcessionSubjectType, string> = {
    [ConcessionSubjectType.Construction]: "construction",
    [ConcessionSubjectType.Services]: "services",
    // bgp001 has no legacy subject options (ADR migration-0002), so a legacy
    // subject prefills nothing.
    [ConcessionSubjectType.LegacyUseZk2018]: "",
    [ConcessionSubjectType.LegacyConstructionZk2006]: "",
    [ConcessionSubjectType.LegacyServicesZk2006]: "",
    [ConcessionSubjectType.LegacySpecialUseStatePropertyZk1995]: "",
    [ConcessionSubjectType.LegacySpecialUseMunicipalPropertyZos]: "",
};

const procedureTypeCodes: Record<ProcedureType, string> = {
    [ProcedureType.Open]: "open",
    [ProcedureType.CompetitiveNegotiation]: "neg-w-call",
    [ProcedureType.CompetitiveDialogue]: "comp-dial",
    [ProcedureType.SocialSpecific]: "",
};

// The repeat procedure notice names the procedure type with its own options
// (т. 3.1), and states which documents the repeat receives by it (т. 4.3). The
// texts are notice answer values rather than interface copy, so they are raw
// Bulgarian strings (docs/localization.md, "Exceptions").
const repeatNoticeProcedureTypeCodes: Record<ProcedureType, string> = {
    [ProcedureType.Open]: "open",
    [ProcedureType.CompetitiveNegotiation]: "competitiveNegotiation",
    [ProcedureType.CompetitiveDialogue]: "competitiveDialogue",
    [ProcedureType.SocialSpecific]: "art52_3",
};

const repeatSubmissionTypeTexts: Record<ProcedureType, string> = {
    [ProcedureType.Open]: "заявления и оферти",
    [ProcedureType.CompetitiveNegotiation]: "заявления",
    [ProcedureType.CompetitiveDialogue]: "заявления и предварителни оферти",
    [ProcedureType.SocialSpecific]:
        "оферти и/или други документи, определени от концедента",
};

const repeatConditionsModeCodes: Record<RepeatProcedureConditionType, string> =
    {
        [RepeatProcedureConditionType.SameConditionsExceptDeadlines]:
            "SAME_CONDITIONS",
        [RepeatProcedureConditionType.WithApprovedChanges]:
            "NON_SUBSTANTIAL_CHANGES",
    };

const officialJournalPublicationSource = "OJ_EU";
const stateGazettePublicationSource = "STATE_GAZETTE";

const repeatSourceIds = [
    "previousProcedure.initialNoticePublicationSource",
    "previousProcedure.initialNoticePublicationNumber",
    "previousProcedure.initialNoticePublicationDate",
    "previousProcedure.hasCorrections",
    "previousProcedure.correctionPublicationSources",
    "previousProcedure.correctionPublicationNumbers",
    "previousProcedure.correctionPublicationDates",
    "previousProcedure.registryId",
    "terminationDecision.legalBasisText",
    "terminationDecision.additionalLegalBasis",
    "terminationDecision.factualCircumstances",
    "terminationDecision.number",
    "terminationDecision.date",
    "terminationDecision.repeatConditionsMode",
    "terminationDecision.noticeChangeLocations",
    "terminationDecision.noticeChangePreviousTexts",
    "terminationDecision.noticeChangeNewTexts",
    "terminationDecision.documentationChangeLocations",
    "terminationDecision.documentationChangePreviousTexts",
    "terminationDecision.documentationChangeNewTexts",
] as const;

const openingDecisionSourceIds = [
    "openingDecision.decisionNumber",
    "openingDecision.decisionDate",
] as const;

// A migrated procedure has no opening decision row: its notice carries the
// legacy decision's number and date, which its corrigenda keep rather than
// clear (docs/adr/migration/migration-0006-legacy-procedures-migration.md).
const migratedProcedureBlankTolerantSourceIds: ReadonlySet<string> = new Set(
    openingDecisionSourceIds,
);

const jointConcessionSourceIds = [
    "procedure.grantorTypeCode",
    "procedure.jointAuthorityTypes",
] as const;

// bgp001 names the grantor by office rather than by the kind of authority it is,
// and offers the joint option for a concession conducted under a joint
// concession agreement.
const grantorTypeCodes: Record<ConcedentType, string> = {
    [ConcedentType.State]: "minister",
    [ConcedentType.Municipal]: "mayor",
};

const jointGrantorTypeCode = "jointConcessionAuthority";

// `Вид на органа` uses bgp001's own grantor vocabulary, so the joint authority
// rows agree with the wording of the grantor radio directly above them. These
// are notice answer values rather than interface copy, so they are raw
// Bulgarian strings (docs/localization.md, "Exceptions").
const jointAuthorityTypeNames: Record<ConcedentType, string> = {
    [ConcedentType.State]: "Министър",
    [ConcedentType.Municipal]: "Кмет на община",
};

function toEuFundedCode(euFunded: boolean | null): string {
    if (euFunded === null) {
        return "";
    }

    return euFunded ? "eu-funds" : "no-eu-funds";
}

// The Bulgarian forms present a stored boolean as a yes/no option pair, so an
// unanswered source stays "" rather than defaulting to "no" — the notice must
// not assert an answer the procedure has not given.
function toYesNoCode(value: boolean | null): string {
    if (value === null) {
        return "";
    }

    return value ? "yes" : "no";
}

// A per-option checkbox reflects membership in the procedure's sub-type set, so
// an absent sub-type is a definite "false" rather than an empty answer.
function toMembershipCode(
    subTypes: readonly string[],
    subType: string,
): string {
    return subTypes.includes(subType) ? "true" : "false";
}

// The deadline is one instant in the registry's wall clock; the notice splits it
// into the date and time fields the specification asks for. The registry zone is
// pinned so a process running in UTC does not date a 00:30 Sofia deadline to the
// previous day.
function toDeadlineDate(deadline: Date | null): string {
    return deadline
        ? format(deadline, "yyyy-MM-dd", { in: tz(registryTimeZone) })
        : "";
}

function toDeadlineTime(deadline: Date | null): string {
    return deadline
        ? format(deadline, "HH:mm", { in: tz(registryTimeZone) })
        : "";
}

function toIsoDate(value: Date | null): string {
    return value
        ? format(value, "yyyy-MM-dd", { in: tz(registryTimeZone) })
        : "";
}

// The notice models the concession's location as a repeatable group while the
// procedure records exactly one, so the group is bound from single-entry
// index-aligned columns. A partially filled location yields no row at all
// rather than columns of differing length, which would leave the group's
// instance count depending on which binding happened to be applied last.
function toObjectLocationColumns(procedure: Procedure): {
    readonly settlements: string[];
    readonly settlementNames: string[];
    readonly municipalities: string[];
    readonly nutsCodes: string[];
    readonly nutsLvl3Code: string;
} {
    const settlement = procedure.objectSettlement;
    const municipality = procedure.objectMunicipality;
    const nutsCode = procedure.objectNutsCode;

    if (settlement === null || municipality === null || nutsCode === null) {
        return {
            settlements: [],
            settlementNames: [],
            municipalities: [],
            nutsCodes: [],
            nutsLvl3Code: "",
        };
    }

    return {
        settlements: [settlement],
        // The register stores the settlement as a nomenclature id; the eForms
        // notice states the place as free text, so the name is resolved here.
        // An id outside the nomenclature yields "" rather than the raw id, so
        // a notice never publishes an internal id as a place name.
        settlementNames: [settlements.getById(settlement)?.name ?? ""],
        municipalities: [municipality],
        nutsCodes: [nutsCode],
        // The eForms notice accepts only the nuts-lvl3 codelist while the
        // register lets the author pick any NUTS level, so a coarser code
        // resolves empty and its omit-when-empty binding leaves the notice
        // field to the author.
        nutsLvl3Code: nutsCodes.isLevel3(nutsCode) ? nutsCode : "",
    };
}

interface PublicationCitation {
    readonly source: string;
    readonly number: string;
    readonly date: string;
}

// Where a publication of the terminated procedure appeared, as the repeat
// notice cites it: a TED notice by the number and date TED published it under,
// a Bulgarian one by the Държавен вестник issue the officer recorded.
function toPublicationCitation(
    publication: PublishedPublicationRecord,
): PublicationCitation {
    if (publication.formKey.startsWith(eformsTedFormKeyPrefix)) {
        return {
            source: officialJournalPublicationSource,
            number: publication.publicationNumber ?? "",
            date: toIsoDate(publication.publishedAt),
        };
    }

    return {
        source: stateGazettePublicationSource,
        number: publication.stateGazetteIssueNumber ?? "",
        date: toIsoDate(publication.stateGazetteIssueDate),
    };
}

// A migrated above-threshold procedure has no opening notice row here: its
// notice stayed in the previous registry, which kept only the OJ S number.
function toInitialNoticeCitation(
    initialNotice: PublishedPublicationRecord | undefined,
    sourceProcedure: Procedure | null,
): PublicationCitation {
    if (initialNotice) {
        return toPublicationCitation(initialNotice);
    }

    const legacyOjsNumber = sourceProcedure?.legacyOjsNumber ?? null;

    return {
        source:
            legacyOjsNumber === null ? "" : officialJournalPublicationSource,
        number: legacyOjsNumber ?? "",
        date: "",
    };
}

function toLotDescription(procedure: Procedure): string {
    return [procedure.subjectShortDescription, procedure.objectShortDescription]
        .filter((part): part is string => part != null && part.trim() !== "")
        .join("\n\n");
}

export function createProcedureBindingResolver(
    procedure: Procedure,
): PublicationFormBindingResolver {
    const constructionSubTypes = procedure.constructionSubTypes;
    const servicesSubTypes = procedure.servicesSubTypes;
    const awardCriteria = procedure.awardCriteria ?? [];
    const objectLocation = toObjectLocationColumns(procedure);
    // eForms subtype 19 keeps two deadline pairs: receipt of tenders (BT-131)
    // for an open procedure and receipt of requests (BT-1311) for the
    // multi-stage ones. Each pair's time field shows once its date holds a
    // value, so the pair the procedure type does not use must stay empty.
    const tenderSubmissionDeadline =
        procedure.procedureType === ProcedureType.Open
            ? procedure.submissionDeadline
            : null;
    const requestSubmissionDeadline =
        procedure.procedureType === ProcedureType.CompetitiveNegotiation ||
        procedure.procedureType === ProcedureType.CompetitiveDialogue
            ? procedure.submissionDeadline
            : null;

    const bySource: Record<string, PublicationFormAnswerValue> = {
        "procedure.concessionName": procedure.concessionName,
        "procedure.concedentName": procedure.concedentName,
        "procedure.jointAuthorityNames": procedure.isJointProcedure
            ? [
                  procedure.concedentName,
                  ...procedure.jointConcedents.map(
                      (jointConcedent) => jointConcedent.concedentName,
                  ),
              ]
            : [],
        "procedure.subjectShortDescription":
            procedure.subjectShortDescription ?? "",
        "procedure.objectShortDescription":
            procedure.objectShortDescription ?? "",
        "procedure.concessionTerritory": procedure.concessionTerritory ?? "",
        "procedure.objectLocationSettlements": objectLocation.settlements,
        "procedure.objectLocationSettlementNames":
            objectLocation.settlementNames,
        "procedure.objectLocationMunicipalities": objectLocation.municipalities,
        "procedure.objectLocationNutsCodes": objectLocation.nutsCodes,
        "procedure.objectNutsLvl3Code": objectLocation.nutsLvl3Code,
        "procedure.lotDescription": toLotDescription(procedure),
        "procedure.estimatedValueEur":
            procedure.estimatedValueEur != null
                ? String(procedure.estimatedValueEur)
                : "",
        "procedure.cpvMain": procedure.cpvMain ?? "",
        "procedure.cpvAdditional": procedure.cpvAdditional,
        "procedure.contractNature":
            procedure.concessionSubjectType !== null
                ? contractNatureCodes[procedure.concessionSubjectType]
                : "",
        "procedure.concessionSubjectTypeCode":
            procedure.concessionSubjectType !== null
                ? concessionSubjectTypeCodes[procedure.concessionSubjectType]
                : "",
        "procedure.constructionIncludesConstructionExecution": toMembershipCode(
            constructionSubTypes,
            ConstructionSubType.NewBuild,
        ),
        "procedure.constructionIncludesReconstructionOrMajorRepair":
            toMembershipCode(
                constructionSubTypes,
                ConstructionSubType.Reconstruction,
            ),
        "procedure.constructionIncludesCurrentRepairAndMaintenance":
            toMembershipCode(
                constructionSubTypes,
                ConstructionSubType.Maintenance,
            ),
        "procedure.constructionIncludesServicesManagement": toMembershipCode(
            constructionSubTypes,
            ConstructionSubType.Services101,
        ),
        "procedure.constructionIncludesEconomicActivities": toMembershipCode(
            constructionSubTypes,
            ConstructionSubType.Business,
        ),
        "procedure.servicesIncludesWorksArt723": toMembershipCode(
            servicesSubTypes,
            ServicesSubType.Construction723,
        ),
        "procedure.servicesIncludesSocialOrSpecificServices": toMembershipCode(
            servicesSubTypes,
            ServicesSubType.SocialAnnex3,
        ),
        "procedure.servicesIncludesEconomicActivities": toMembershipCode(
            servicesSubTypes,
            ServicesSubType.Business,
        ),
        "procedure.isSectoralActivityCode": toYesNoCode(
            procedure.isSectorActivity,
        ),
        "procedure.isReservedConcessionCode": toYesNoCode(
            procedure.isReservedConcession,
        ),
        "procedure.maxDurationMonths":
            procedure.maxDurationMonths != null
                ? String(procedure.maxDurationMonths)
                : "",
        "procedure.durationCanChangeByOfferCode": toYesNoCode(
            procedure.durationCanChangeByOffer,
        ),
        "procedure.submissionDeadlineDate": toDeadlineDate(
            procedure.submissionDeadline,
        ),
        "procedure.submissionDeadlineTime": toDeadlineTime(
            procedure.submissionDeadline,
        ),
        "procedure.tenderSubmissionDeadlineDate": toDeadlineDate(
            tenderSubmissionDeadline,
        ),
        "procedure.tenderSubmissionDeadlineTime": toDeadlineTime(
            tenderSubmissionDeadline,
        ),
        "procedure.requestSubmissionDeadlineDate": toDeadlineDate(
            requestSubmissionDeadline,
        ),
        "procedure.requestSubmissionDeadlineTime": toDeadlineTime(
            requestSubmissionDeadline,
        ),
        // eForms subtype 14 has no tender or request deadline and asks for the
        // deadline to express interest instead. The procedure runs as it does
        // after a concession notice — submission until its deadline, then the
        // commission — so that deadline is the submission deadline for every
        // procedure type, «Процедура за социални и други специфични услуги»
        // included (docs/adr/0032-zk-light-regime-social-services-notices.md).
        "procedure.interestExpressionDeadlineDate": toDeadlineDate(
            procedure.submissionDeadline,
        ),
        "procedure.interestExpressionDeadlineTime": toDeadlineTime(
            procedure.submissionDeadline,
        ),
        "procedure.awardCriteriaNames": awardCriteria.map(
            (criterion) => criterion.criterionName,
        ),
        "procedure.awardCriteriaWeights": awardCriteria.map((criterion) =>
            String(criterion.relativeWeight),
        ),
        "procedure.procedureType":
            procedure.procedureType !== null
                ? procedureTypeCodes[procedure.procedureType]
                : "",
        "procedure.procedureTypeCode":
            procedure.procedureType !== null
                ? repeatNoticeProcedureTypeCodes[procedure.procedureType]
                : "",
        "procedure.repeatSubmissionTypeText":
            procedure.procedureType !== null
                ? repeatSubmissionTypeTexts[procedure.procedureType]
                : "",
        "procedure.euFundedCode": toEuFundedCode(procedure.euFunded),
        "procedure.euFundedProjectCode": toYesNoCode(procedure.euFunded),
        "procedure.euProjectInfo": procedure.euProjectInfo ?? "",
    };

    // The decision approving the notice belongs to another feature of this
    // module, so it is read only when a caller actually asks for one of its
    // fields — most binding resolutions never touch it.
    const resolveOpeningDecisionValues = async (): Promise<
        Record<string, PublicationFormAnswerValue>
    > => {
        const openingDecision = await getOpeningDecisionByProcedureId(
            procedure.publicationOwningProcedureId,
        );

        return {
            "openingDecision.decisionNumber":
                openingDecision?.decisionNumber ?? "",
            "openingDecision.decisionDate": toIsoDate(
                openingDecision?.decisionDate ?? null,
            ),
        };
    };

    // The concedents' types behind the grantor block, read only when the
    // Bulgarian notice actually asks for one of its source ids — the eForms
    // notice never does, so its resolutions pay nothing for this. The names are
    // the procedure's own snapshot (ADR 0038) and never read from here.
    const resolveJointConcessionValues = async (): Promise<
        Record<string, PublicationFormAnswerValue>
    > => {
        const [primary, ...jointConcedents] = await Promise.all(
            [
                procedure.concedentOrganizationId,
                ...procedure.jointConcedentOrganizationIds,
            ].map((organizationId) =>
                getConcedentOrganizationNameAndType(organizationId),
            ),
        );

        if (!procedure.isJointProcedure) {
            return {
                "procedure.grantorTypeCode":
                    primary === null
                        ? ""
                        : grantorTypeCodes[primary.concedentType],
                "procedure.jointAuthorityTypes": [],
            };
        }

        const authorities = [primary, ...jointConcedents].filter(
            (authority) => authority !== null,
        );

        return {
            "procedure.grantorTypeCode": jointGrantorTypeCode,
            "procedure.jointAuthorityTypes": authorities.map(
                (authority) => jointAuthorityTypeNames[authority.concedentType],
            ),
        };
    };

    // Everything the repeat notice says about the procedure it repeats — its
    // publications, its registry file and the decision that terminated it. The
    // source is the direct predecessor. An amendment of a repeat corrects the
    // repeat's notice but is not itself a repeat, so its source is found through
    // the procedure it amends.
    const resolveRepeatSourceValues = async (): Promise<
        Record<string, PublicationFormAnswerValue>
    > => {
        const repeatProcedure = procedure.isAmendment
            ? await getProcedure(procedure.publicationOwningProcedureId)
            : procedure;
        const sourceProcedureId = repeatProcedure?.repeatOfProcedureId ?? null;

        if (repeatProcedure === null || sourceProcedureId === null) {
            return {};
        }

        const { batchId } = repeatProcedure;
        const [sourceProcedure, publications, registryId, terminationDecision] =
            await Promise.all([
                getProcedure(sourceProcedureId),
                procedurePublicationReadOnlyRepository.findPublishedByProcedureId(
                    sourceProcedureId,
                ),
                batchId === null
                    ? null
                    : getProcedureBatchPublicationNumber(batchId),
                getTerminationDecisionByProcedureId(sourceProcedureId),
            ]);

        const initialNotice = toInitialNoticeCitation(
            publications.find(
                (publication) =>
                    publication.kind ===
                    ProcedurePublicationKind.ConcessionNotice,
            ),
            sourceProcedure,
        );
        const corrections = publications
            .filter(
                (publication) =>
                    publication.kind === ProcedurePublicationKind.Corrigendum,
            )
            .map(toPublicationCitation);
        const terminationLegalBasis =
            terminationDecision?.terminationLegalBasis ?? null;
        const repeatConditionType =
            terminationDecision?.repeatProcedureConditionType ?? null;
        const noticeChanges = terminationDecision?.openingNoticeChanges ?? [];
        const documentationChanges =
            terminationDecision?.documentationChanges ?? [];

        return {
            "previousProcedure.initialNoticePublicationSource":
                initialNotice.source,
            "previousProcedure.initialNoticePublicationNumber":
                initialNotice.number,
            "previousProcedure.initialNoticePublicationDate":
                initialNotice.date,
            "previousProcedure.hasCorrections": toYesNoCode(
                corrections.length > 0,
            ),
            "previousProcedure.correctionPublicationSources": corrections.map(
                (correction) => correction.source,
            ),
            "previousProcedure.correctionPublicationNumbers": corrections.map(
                (correction) => correction.number,
            ),
            "previousProcedure.correctionPublicationDates": corrections.map(
                (correction) => correction.date,
            ),
            "previousProcedure.registryId": registryId ?? "",
            "terminationDecision.legalBasisText":
                terminationLegalBasis === null
                    ? ""
                    : getTerminationLegalBasisText(terminationLegalBasis),
            "terminationDecision.additionalLegalBasis":
                terminationDecision?.additionalLegalBasis ?? "",
            "terminationDecision.factualCircumstances":
                terminationDecision?.factualCircumstances ?? "",
            "terminationDecision.number":
                terminationDecision?.decisionNumber ?? "",
            "terminationDecision.date": toIsoDate(
                terminationDecision?.decisionDate ?? null,
            ),
            "terminationDecision.repeatConditionsMode":
                repeatConditionType === null
                    ? ""
                    : repeatConditionsModeCodes[repeatConditionType],
            "terminationDecision.noticeChangeLocations": noticeChanges.map(
                (change) => change.noticeSectionReference,
            ),
            "terminationDecision.noticeChangePreviousTexts": noticeChanges.map(
                (change) => change.oldText,
            ),
            "terminationDecision.noticeChangeNewTexts": noticeChanges.map(
                (change) => change.newText,
            ),
            "terminationDecision.documentationChangeLocations":
                documentationChanges.map(
                    (change) => change.documentSectionReference,
                ),
            "terminationDecision.documentationChangePreviousTexts":
                documentationChanges.map((change) => change.oldText),
            "terminationDecision.documentationChangeNewTexts":
                documentationChanges.map((change) => change.newText),
        };
    };

    return {
        blankTolerantSourceIds: procedure.isMigrated
            ? migratedProcedureBlankTolerantSourceIds
            : undefined,
        async resolve(
            sourceIds: readonly string[],
        ): Promise<Record<string, PublicationFormAnswerValue>> {
            // Read only for a procedure that repeats another, or amends one
            // that does: no other procedure pays for the reads.
            const requestsRepeatSource =
                (procedure.isRepeat || procedure.isAmendment) &&
                repeatSourceIds.some((sourceId) =>
                    sourceIds.includes(sourceId),
                );
            const [
                openingDecisionValues,
                jointConcessionValues,
                repeatSourceValues,
            ] = await Promise.all([
                openingDecisionSourceIds.some((sourceId) =>
                    sourceIds.includes(sourceId),
                )
                    ? resolveOpeningDecisionValues()
                    : null,
                jointConcessionSourceIds.some((sourceId) =>
                    sourceIds.includes(sourceId),
                )
                    ? resolveJointConcessionValues()
                    : null,
                requestsRepeatSource ? resolveRepeatSourceValues() : null,
            ]);

            const available: Record<string, PublicationFormAnswerValue> = {
                ...bySource,
                ...openingDecisionValues,
                ...jointConcessionValues,
                ...repeatSourceValues,
            };

            const resolved: Record<string, PublicationFormAnswerValue> = {};
            for (const sourceId of sourceIds) {
                if (Object.hasOwn(available, sourceId)) {
                    resolved[sourceId] = available[sourceId];
                }
            }

            return resolved;
        },
    };
}
