import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { getConcedentOrganizationNameAndType } from "@/modules/core/contract";
import { getProcedureOpeningAct } from "../../../opening-decision";
import { getProcedure, type Procedure } from "../../../procedure";
import { getLegalBasisConcedentClause } from "../../documents/concessionaire-selection-decision-document-content";
import type { AwardedParticipant } from "../../domain/concessionaire-selection-decision";
import type { ConcessionaireSelectionDecisionDocumentStatus } from "../../domain/concessionaire-selection-decision-document-status";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";
import { ConcessionaireSelectionDecisionStatus } from "../../domain/concessionaire-selection-decision-status";
import type { ContractSigningSubject } from "../../domain/contract-signing-subject";
import type { SecondRankAwardReason } from "../../domain/second-rank-award-reason";
import { concessionaireSelectionDecisionDocumentReadOnlyRepository } from "../../infrastructure/concessionaire-selection-decision-document-read-only-repository";
import { concessionaireSelectionDecisionRepository } from "../../infrastructure/concessionaire-selection-decision-repository";

export interface ConcessionaireSelectionDecisionDocumentView {
    readonly id: string;
    readonly status: ConcessionaireSelectionDecisionDocumentStatus;
    readonly createdAt: Date;
    readonly updatedAt: Date;
}

export interface ConcessionaireSelectionDecisionView {
    readonly procedure: Pick<
        Procedure,
        "id" | "concedentOrganizationId" | "concessionName" | "status"
    >;
    readonly decision: {
        readonly id: string;
        readonly kind: ConcessionaireSelectionDecisionKind;
        readonly status: ConcessionaireSelectionDecisionStatus;
        readonly isSigned: boolean;
        readonly isDeletable: boolean;
        readonly legalBasisBase: string;
        readonly legalBasisArt17: string | null;
        readonly notificationText: string;
        readonly appealText: string;
        readonly concessionName: string;
        readonly grantorTitle: string | null;
        readonly isOpenedByRepeatTerminationDecision: boolean;
        readonly openingDecisionNumber: string | null;
        readonly openingDecisionDate: Date | null;
        readonly previousAwardDecisionNumber: string | null;
        readonly previousAwardDecisionDate: Date | null;
        readonly additionalLegalBasis: string | null;
        readonly commissionProtocolNumber: string | null;
        readonly commissionProtocolDate: Date | null;
        readonly commissionAppointmentAct: string | null;
        readonly otherFactualCircumstances: string | null;
        readonly awardedParticipant: AwardedParticipant | null;
        readonly technicalFunctionalRequirements: readonly string[];
        readonly concessionValue: number | null;
        readonly otherFinancialEconomicRequirements: readonly string[];
        readonly legalRequirements: readonly string[];
        readonly secondRankAwardReason: SecondRankAwardReason | null;
        readonly improvementConditionRequired: boolean | null;
        readonly improvementConditions: string | null;
        readonly contractSigningSubject: ContractSigningSubject | null;
        readonly contractSigningTermDays: number | null;
        readonly additionalDispositiveItems: readonly string[];
        readonly motives: string | null;
        readonly signatoryName: string | null;
        readonly signedDocumentId: string | null;
        readonly decisionNumber: string | null;
        readonly decisionDate: Date | null;
    };
    readonly documents: readonly ConcessionaireSelectionDecisionDocumentView[];
    /**
     * Set on a first-ranked decision's view once a second-place decision exists,
     * so the page can say that the award it shows has been superseded and link
     * to the decision that supersedes it.
     */
    readonly secondRankDecisionId: string | null;
}

export async function getConcessionaireSelectionDecisionView(
    concessionaireSelectionDecisionId: string,
): Promise<Result<ConcessionaireSelectionDecisionView>> {
    const decision = await concessionaireSelectionDecisionRepository.findById(
        concessionaireSelectionDecisionId,
    );

    if (!decision) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const [procedure, siblings] = await Promise.all([
        getProcedure(decision.procedureId),
        concessionaireSelectionDecisionRepository.findAllByProcedureId(
            decision.procedureId,
        ),
    ]);

    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const [documents, concedent, openingAct] = await Promise.all([
        concessionaireSelectionDecisionDocumentReadOnlyRepository.findAllByDecisionId(
            decision.id,
        ),
        getConcedentOrganizationNameAndType(procedure.concedentOrganizationId),
        getProcedureOpeningAct(procedure.id),
    ]);

    const firstRankedDecision = siblings.find(
        (sibling) =>
            sibling.kind === ConcessionaireSelectionDecisionKind.FirstRanked,
    );
    const secondRankedDecision = siblings.find(
        (sibling) =>
            sibling.kind === ConcessionaireSelectionDecisionKind.SecondRanked,
    );

    return success({
        procedure: {
            id: procedure.id,
            concedentOrganizationId: procedure.concedentOrganizationId,
            concessionName: procedure.concessionName,
            status: procedure.status,
        },
        decision: {
            id: decision.id,
            kind: decision.kind,
            status: decision.status,
            isSigned:
                decision.status ===
                ConcessionaireSelectionDecisionStatus.Signed,
            isDeletable: decision.isDeletable,
            legalBasisBase: decision.legalBasisBase,
            legalBasisArt17: concedent
                ? getLegalBasisConcedentClause({
                      concedentType: concedent.concedentType,
                      isJointProcedure: procedure.isJointProcedure,
                  })
                : null,
            notificationText: decision.notificationText,
            appealText: decision.appealText,
            concessionName: procedure.concessionName,
            grantorTitle: procedure.concedentName,
            isOpenedByRepeatTerminationDecision:
                openingAct?.kind === "repeatTerminationDecision",
            openingDecisionNumber: openingAct?.decisionNumber ?? null,
            openingDecisionDate: openingAct?.decisionDate ?? null,
            previousAwardDecisionNumber: decision.isSecondRanked
                ? (firstRankedDecision?.decisionNumber ?? null)
                : null,
            previousAwardDecisionDate: decision.isSecondRanked
                ? (firstRankedDecision?.decisionDate ?? null)
                : null,
            additionalLegalBasis: decision.additionalLegalBasis,
            commissionProtocolNumber: decision.commissionProtocolNumber,
            commissionProtocolDate: decision.commissionProtocolDate,
            commissionAppointmentAct: decision.commissionAppointmentAct,
            otherFactualCircumstances: decision.otherFactualCircumstances,
            awardedParticipant: decision.awardedParticipant,
            technicalFunctionalRequirements:
                decision.technicalFunctionalRequirements,
            concessionValue: decision.concessionValue,
            otherFinancialEconomicRequirements:
                decision.otherFinancialEconomicRequirements,
            legalRequirements: decision.legalRequirements,
            secondRankAwardReason: decision.secondRankAwardReason,
            improvementConditionRequired: decision.improvementConditionRequired,
            improvementConditions: decision.improvementConditions,
            contractSigningSubject: decision.contractSigningSubject,
            contractSigningTermDays: decision.contractSigningTermDays,
            additionalDispositiveItems: decision.additionalDispositiveItems,
            motives: decision.motives,
            signatoryName: decision.signatoryName,
            signedDocumentId: decision.signedDocumentId,
            decisionNumber: decision.decisionNumber,
            decisionDate: decision.decisionDate,
        },
        documents: documents.map((document) => ({
            id: document.id,
            status: document.status,
            createdAt: document.createdAt,
            updatedAt: document.updatedAt,
        })),
        secondRankDecisionId: decision.isSecondRanked
            ? null
            : (secondRankedDecision?.id ?? null),
    });
}
