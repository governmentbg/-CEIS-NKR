import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-client";
import { ComplainantType } from "../domain/complainant-type";
import { ComplaintReviewBody } from "../domain/complaint-review-body";
import { ComplaintSubject } from "../domain/complaint-subject";
import { ProcedureComplaintDecisionType } from "../domain/procedure-complaint-decision-type";
import { ProcedureComplaintStatus } from "../domain/procedure-complaint-status";

export const complaintStatusKeywords: Record<
    ProcedureComplaintStatus,
    Keyword
> = {
    [ProcedureComplaintStatus.Draft]: str.procedures.complaints.statuses.draft,
    [ProcedureComplaintStatus.Filled]:
        str.procedures.complaints.statuses.filled,
    [ProcedureComplaintStatus.Published]:
        str.procedures.complaints.statuses.published,
};

type ComplaintDecisionTypeKeywords = {
    readonly type: Keyword;
    readonly title: Keyword;
    readonly add: Keyword;
    readonly saved: Keyword;
    readonly download: Keyword;
    readonly confirm: {
        readonly title: Keyword;
        readonly description: Keyword;
    };
    readonly fields: {
        readonly reviewBody: Keyword;
        readonly number: Keyword;
        readonly date: Keyword;
        readonly document: Keyword;
    };
};

// Decisions and rulings share one form and one card; only their wording differs.
export const complaintDecisionTypeKeywords: Record<
    ProcedureComplaintDecisionType,
    ComplaintDecisionTypeKeywords
> = {
    [ProcedureComplaintDecisionType.Decision]: {
        ...str.procedures.complaints.decisions.decision,
        type: str.procedures.complaints.decisions.types.decision,
        download: str.procedures.complaints.download.decision,
    },
    [ProcedureComplaintDecisionType.Ruling]: {
        ...str.procedures.complaints.decisions.ruling,
        type: str.procedures.complaints.decisions.types.ruling,
        download: str.procedures.complaints.download.ruling,
    },
};

export const complainantTypeKeywords: Record<ComplainantType, Keyword> = {
    [ComplainantType.NaturalPerson]:
        str.procedures.complaints.complainantTypes.naturalPerson,
    [ComplainantType.LegalEntity]:
        str.procedures.complaints.complainantTypes.legalEntity,
};

export const complaintReviewBodyKeywords: Record<ComplaintReviewBody, Keyword> =
    {
        [ComplaintReviewBody.Cpc]: str.procedures.complaints.reviewBodies.cpc,
        [ComplaintReviewBody.Sac]: str.procedures.complaints.reviewBodies.sac,
    };

type ComplaintRegistrationKeywords = {
    readonly regNumber: Keyword;
    readonly regNumberHint: Keyword;
    readonly submitDate: Keyword;
};

// The registration number and the filing date belong to whichever body the
// complaint was filed with, so their labels name that body.
export const complaintRegistrationKeywords: Record<
    ComplaintReviewBody,
    ComplaintRegistrationKeywords
> = {
    [ComplaintReviewBody.Cpc]: {
        regNumber: str.procedures.complaints.fields.complaintRegNumber.cpc,
        regNumberHint: str.procedures.complaints.hints.complaintRegNumber.cpc,
        submitDate: str.procedures.complaints.fields.complaintSubmitDate.cpc,
    },
    [ComplaintReviewBody.Sac]: {
        regNumber: str.procedures.complaints.fields.complaintRegNumber.sac,
        regNumberHint: str.procedures.complaints.hints.complaintRegNumber.sac,
        submitDate: str.procedures.complaints.fields.complaintSubmitDate.sac,
    },
};

const complaintSubjectKeywords: Record<ComplaintSubject, Keyword> = {
    [ComplaintSubject.OpeningDecision]:
        str.procedures.complaints.subjects.openingDecision,
    [ComplaintSubject.ConcessionaireSelectionDecision]:
        str.procedures.complaints.subjects.concessionaireSelectionDecision,
    [ComplaintSubject.SecondRankConcessionaireSelectionDecision]:
        str.procedures.complaints.subjects
            .secondRankConcessionaireSelectionDecision,
    [ComplaintSubject.TerminationDecision]:
        str.procedures.complaints.subjects.terminationDecision,
    [ComplaintSubject.TerminationWithNewProcedureDecision]:
        str.procedures.complaints.subjects.terminationWithNewProcedureDecision,
    [ComplaintSubject.TerminationWithRepeatProcedureDecision]:
        str.procedures.complaints.subjects
            .terminationWithRepeatProcedureDecision,
    [ComplaintSubject.CommissionExclusionDecision]:
        str.procedures.complaints.subjects.commissionExclusionDecision,
    [ComplaintSubject.OtherConcedentDecision]:
        str.procedures.complaints.subjects.otherConcedentDecision,
    [ComplaintSubject.Action]: str.procedures.complaints.subjects.action,
    [ComplaintSubject.Inaction]: str.procedures.complaints.subjects.inaction,
    [ComplaintSubject.CpcDecisionOnMerits]:
        str.procedures.complaints.subjects.cpcDecisionOnMerits,
    [ComplaintSubject.CpcRuling]: str.procedures.complaints.subjects.cpcRuling,
};

// A repeat is opened by the decision that terminated its predecessor, so the
// subject keeps its stored value but names that decision (ADR 0039).
export function complaintSubjectKeyword(
    subject: ComplaintSubject,
    isRepeatProcedure: boolean,
): Keyword {
    if (isRepeatProcedure && subject === ComplaintSubject.OpeningDecision) {
        return str.procedures.complaints.subjects.repeatOpeningDecision;
    }

    return complaintSubjectKeywords[subject];
}
