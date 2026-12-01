import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-keywords";
import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { councilApprovalDocumentTypeKeyword } from "../../../components/decision-council-approval-keyword";
import { NewProcedureOpeningNoticeType } from "../domain/new-procedure-opening-notice-type";
import { RepeatProcedureConditionType } from "../domain/repeat-procedure-condition-type";
import { TerminationDecisionDocumentType } from "../domain/termination-decision-document-type";
import { TerminationDecisionStatus } from "../domain/termination-decision-status";
import { TerminationDecisionType } from "../domain/termination-decision-type";
import { TerminationLegalBasis } from "../domain/termination-legal-basis";

const decision = str.procedures.decision;
const termination = str.procedures.terminationDecision;

export function terminationDecisionStatusKeyword(
    status: TerminationDecisionStatus,
): Keyword {
    switch (status) {
        case TerminationDecisionStatus.Draft:
            return decision.statuses.draft;
        case TerminationDecisionStatus.ReadyForApproval:
            return decision.statuses.readyForApproval;
        case TerminationDecisionStatus.SentForApproval:
            return decision.statuses.sentForApproval;
        case TerminationDecisionStatus.Approved:
            return decision.statuses.approved;
        case TerminationDecisionStatus.ReadyForSign:
            return decision.statuses.readyForSign;
        case TerminationDecisionStatus.Signed:
            return decision.statuses.signed;
    }
}

export function terminationDecisionDocumentTypeKeyword(
    type: TerminationDecisionDocumentType,
    concedentType: ConcedentType,
): Keyword {
    switch (type) {
        case TerminationDecisionDocumentType.CouncilApproval:
            return councilApprovalDocumentTypeKeyword(concedentType);
        case TerminationDecisionDocumentType.ConcedentSignature:
            return decision.versions.types.concedentSignature;
    }
}

export function terminationDecisionTypeKeyword(
    type: TerminationDecisionType,
): Keyword {
    switch (type) {
        case TerminationDecisionType.TerminateOnly:
            return termination.initialData.decisionTypes.terminateOnly;
        case TerminationDecisionType.TerminateAndRepeatProcedure:
            return termination.initialData.decisionTypes
                .terminateAndRepeatProcedure;
        case TerminationDecisionType.TerminateAndNewProcedure:
            return termination.initialData.decisionTypes
                .terminateAndNewProcedure;
    }
}

export function terminationLegalBasisKeyword(
    legalBasis: TerminationLegalBasis,
): Keyword {
    switch (legalBasis) {
        case TerminationLegalBasis.Art117_1_1:
            return termination.initialData.legalBases.art117_1_1;
        case TerminationLegalBasis.Art117_1_2_Art102_1_3:
            return termination.initialData.legalBases.art117_1_2_art102_1_3;
        case TerminationLegalBasis.Art117_1_3:
            return termination.initialData.legalBases.art117_1_3;
        case TerminationLegalBasis.Art117_1_4:
            return termination.initialData.legalBases.art117_1_4;
        case TerminationLegalBasis.Art117_1_5:
            return termination.initialData.legalBases.art117_1_5;
        case TerminationLegalBasis.Art117_1_6:
            return termination.initialData.legalBases.art117_1_6;
        case TerminationLegalBasis.Art117_1_7_Art115a_1_2_1:
            return termination.initialData.legalBases.art117_1_7_art115a_1_2_1;
        case TerminationLegalBasis.Art117_2_Sentence1_Art29_3:
            return termination.initialData.legalBases
                .art117_2_sentence1_art29_3;
        case TerminationLegalBasis.Art117_2_Sentence2:
            return termination.initialData.legalBases.art117_2_sentence2;
    }
}

export function newProcedureOpeningNoticeTypeKeyword(
    noticeType: NewProcedureOpeningNoticeType,
): Keyword {
    switch (noticeType) {
        case NewProcedureOpeningNoticeType.ConcessionNotice:
            return termination.newProcedure.openingNoticeTypes.concessionNotice;
        case NewProcedureOpeningNoticeType.PriorInformationNotice:
            return termination.newProcedure.openingNoticeTypes
                .priorInformationNotice;
        case NewProcedureOpeningNoticeType.NationalNotice:
            return termination.newProcedure.openingNoticeTypes.nationalNotice;
    }
}

export function repeatProcedureConditionTypeKeyword(
    conditionType: RepeatProcedureConditionType,
): Keyword {
    switch (conditionType) {
        case RepeatProcedureConditionType.SameConditionsExceptDeadlines:
            return termination.repeatProcedure.conditionTypes
                .sameConditionsExceptDeadlines;
        case RepeatProcedureConditionType.WithApprovedChanges:
            return termination.repeatProcedure.conditionTypes
                .withApprovedChanges;
    }
}
