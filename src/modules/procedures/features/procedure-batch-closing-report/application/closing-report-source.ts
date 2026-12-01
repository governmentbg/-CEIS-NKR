import "server-only";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { countries } from "@/building-blocks/domain/nomenclatures";
import {
    getConcedentOrganizationNameAndType,
    getConcedentPublicationProfile,
} from "@/modules/core/contract";
import {
    ConcessionaireSelectionDecisionKind,
    ContractSigningSubject,
    getConcessionaireSelectionDecisions,
    selectEffectiveConcessionaireSelectionDecision,
} from "../../concessionaire-selection-decision";
import {
    getProcedureOpeningAct,
    type ProcedureOpeningAct,
} from "../../opening-decision";
import {
    type ConcessionSubjectType,
    getProcedure,
    getProcedureBatchView,
    type ProcedureBatchView,
    ProcedureStatus,
} from "../../procedure";
import {
    getTerminationDecisionByProcedureId,
    getTerminationLegalBasisText,
    type TerminationDecisionType,
} from "../../termination-decision";
import {
    type ClosingReportContext,
    ProcedureOutcome,
} from "../domain/closing-report-options";

export interface ClosingReportDecisionReference {
    readonly number: string | null;
    readonly date: Date | null;
}

export interface ClosingReportOpeningAct
    extends ClosingReportDecisionReference {
    readonly kind: ProcedureOpeningAct["kind"];
}

export interface ClosingReportAuthority {
    readonly name: string;
    readonly typeName: string;
}

export interface ClosingReportConcedent {
    readonly authorities: readonly ClosingReportAuthority[];
    readonly isJoint: boolean;
    readonly organizationName: string | null;
    readonly settlementName: string | null;
    readonly nutsCode: string | null;
    readonly postCode: string | null;
    readonly streetAddress: string | null;
    readonly email: string | null;
    readonly websiteUrl: string | null;
    readonly phoneNumber: string | null;
    readonly faxNumber: string | null;
}

export interface ClosingReportAwardedParticipant {
    readonly name: string;
    readonly registrationData: string;
    readonly nationalityName: string;
    readonly isGroup: boolean;
}

export interface ClosingReportAwardDecision
    extends ClosingReportDecisionReference {
    readonly isSecondRankedSelected: boolean;
    readonly contractSigningSubject: ContractSigningSubject | null;
    readonly awardedParticipant: ClosingReportAwardedParticipant | null;
    readonly concessionValueEur: number | null;
}

export interface ClosingReportTerminationDecision
    extends ClosingReportDecisionReference {
    readonly decisionType: TerminationDecisionType | null;
    readonly legalBasisText: string | null;
    readonly additionalLegalBasis: string | null;
    readonly factualCircumstances: string | null;
}

// Everything the report loads by itself rather than asks: read from the latest
// procedure of the file — the one whose ending made the file closable — and
// from that procedure's decisions, every time the report is shown or rendered.
export interface ClosingReportSource {
    readonly batchId: string;
    readonly publicationNumber: string;
    readonly latestProcedureId: string;
    readonly context: ClosingReportContext;
    readonly concedent: ClosingReportConcedent;
    readonly concessionName: string;
    readonly concessionSubjectType: ConcessionSubjectType | null;
    readonly isAboveEuropeanThreshold: boolean;
    readonly isReservedConcession: boolean | null;
    readonly isSectorActivity: boolean | null;
    readonly openingDecision: ClosingReportOpeningAct | null;
    readonly awardDecision: ClosingReportAwardDecision | null;
    readonly terminationDecision: ClosingReportTerminationDecision | null;
    readonly estimatedValueEur: number | null;
    readonly maxDurationMonths: number | null;
}

// `Вид на органа` in the national notice names the grantor by office; the
// report repeats that wording, which is document content rather than
// interface copy.
const authorityTypeNames: Record<ConcedentType, string> = {
    [ConcedentType.State]: "Министър",
    [ConcedentType.Municipal]: "Кмет на община",
};

export function getLatestBatchProcedure(batch: ProcedureBatchView) {
    return batch.procedures.at(-1) ?? null;
}

// The file's report source, or null while the file is not ready for one: the
// questions depend on how the latest procedure ended, which is known only once
// every procedure in the file has.
export async function loadClosingReportSource(
    batch: ProcedureBatchView,
): Promise<ClosingReportSource | null> {
    const latest = getLatestBatchProcedure(batch);
    if (!batch.isClosable || latest === null) {
        return null;
    }

    const procedure = await getProcedure(latest.id);
    if (!procedure) {
        return null;
    }

    const isCompleted = procedure.status === ProcedureStatus.Completed;

    const [concedent, openingAct, selectionDecisions, terminationDecision] =
        await Promise.all([
            loadConcedent(
                procedure.concedentOrganizationId,
                procedure.jointConcedentOrganizationIds,
            ),
            getProcedureOpeningAct(procedure.id),
            isCompleted
                ? getConcessionaireSelectionDecisions(procedure.id)
                : Promise.resolve([]),
            isCompleted
                ? Promise.resolve(null)
                : getTerminationDecisionByProcedureId(procedure.id),
        ]);

    const effectiveDecision =
        selectEffectiveConcessionaireSelectionDecision(selectionDecisions);
    const isSecondRankedSelected =
        effectiveDecision?.kind ===
            ConcessionaireSelectionDecisionKind.SecondRanked &&
        effectiveDecision.isSigned;
    const contractSigningSubject =
        effectiveDecision?.contractSigningSubject ?? null;
    const participant = effectiveDecision?.awardedParticipant ?? null;

    return {
        batchId: batch.id,
        publicationNumber: batch.publicationNumber,
        latestProcedureId: procedure.id,
        context: {
            outcome: isCompleted
                ? ProcedureOutcome.Completed
                : ProcedureOutcome.Terminated,
            procedureType: procedure.procedureType,
            requiresConcessionaireDetails:
                contractSigningSubject !== null &&
                contractSigningSubject !==
                    ContractSigningSubject.AwardedParticipant,
            requiresConcessionDuration:
                procedure.durationCanChangeByOffer !== false,
        },
        concedent,
        concessionName: procedure.concessionName,
        concessionSubjectType: procedure.concessionSubjectType,
        isAboveEuropeanThreshold: procedure.isAboveEuropeanThreshold,
        isReservedConcession: procedure.isReservedConcession,
        isSectorActivity: procedure.isSectorActivity,
        openingDecision: openingAct
            ? {
                  kind: openingAct.kind,
                  number: openingAct.decisionNumber,
                  date: openingAct.decisionDate,
              }
            : null,
        awardDecision: effectiveDecision
            ? {
                  number: effectiveDecision.decisionNumber,
                  date: effectiveDecision.decisionDate,
                  isSecondRankedSelected,
                  contractSigningSubject,
                  awardedParticipant: participant
                      ? {
                            name: participant.name,
                            registrationData: participant.registrationData,
                            // Decisions saved before nationality became a
                            // country code hold free text.
                            nationalityName:
                                countries.getById(participant.nationality)
                                    ?.name ?? participant.nationality,
                            isGroup: participant.isGroup,
                        }
                      : null,
                  concessionValueEur: effectiveDecision.concessionValue,
              }
            : null,
        terminationDecision: terminationDecision
            ? {
                  number: terminationDecision.decisionNumber,
                  date: terminationDecision.decisionDate,
                  decisionType: terminationDecision.terminationDecisionType,
                  legalBasisText:
                      terminationDecision.terminationLegalBasis === null
                          ? null
                          : getTerminationLegalBasisText(
                                terminationDecision.terminationLegalBasis,
                            ),
                  additionalLegalBasis:
                      terminationDecision.additionalLegalBasis,
                  factualCircumstances:
                      terminationDecision.factualCircumstances,
              }
            : null,
        estimatedValueEur: procedure.estimatedValueEur,
        maxDurationMonths: procedure.maxDurationMonths,
    };
}

// The batch page of a procedure, its report source, and whether that page is
// the one the report is edited from — the latest procedure's. Authorizes
// through the batch view, by the file's concedent.
export interface ProcedureBatchClosingReportScope {
    readonly batch: ProcedureBatchView;
    readonly source: ClosingReportSource | null;
    readonly isLatestProcedure: boolean;
}

export async function loadProcedureBatchClosingReportScope(
    procedureId: string,
): Promise<ProcedureBatchClosingReportScope | null> {
    const batch = await getProcedureBatchView(procedureId);
    if (!batch) {
        return null;
    }

    const source = await loadClosingReportSource(batch);

    return {
        batch,
        source,
        isLatestProcedure: getLatestBatchProcedure(batch)?.id === procedureId,
    };
}

async function loadConcedent(
    organizationId: string,
    jointOrganizationIds: readonly string[],
): Promise<ClosingReportConcedent> {
    const [profile, ...authorities] = await Promise.all([
        getConcedentPublicationProfile(organizationId),
        ...[organizationId, ...jointOrganizationIds].map((id) =>
            getConcedentOrganizationNameAndType(id),
        ),
    ]);

    return {
        authorities: authorities
            .filter((authority) => authority !== null)
            .map((authority) => ({
                name: authority.concedentName,
                typeName: authorityTypeNames[authority.concedentType],
            })),
        isJoint: jointOrganizationIds.length > 0,
        organizationName: profile?.organizationName ?? null,
        settlementName: profile?.settlementName ?? null,
        nutsCode: profile?.nutsCode ?? null,
        postCode: profile?.postCode ?? null,
        streetAddress: profile?.streetAddress ?? null,
        email: profile?.email ?? null,
        websiteUrl: profile?.websiteUrl ?? null,
        phoneNumber: profile?.phoneNumber ?? null,
        faxNumber: profile?.faxNumber ?? null,
    };
}
