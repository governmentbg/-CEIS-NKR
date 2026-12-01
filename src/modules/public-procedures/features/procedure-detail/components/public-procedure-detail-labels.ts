import { type Keyword, str } from "@/building-blocks/application/localization";
import { BgPublicationFormKey } from "@/building-blocks/publication-forms-shared/domain";
import {
    PublicComplaintDecisionType,
    PublicComplaintReviewBody,
    PublicProcedureDocumentType,
    PublicProcedurePublicationKind,
    PublicSignedDecisionKind,
    PublicTerminationDecisionType,
} from "../domain/public-procedure-detail-query";
import type {
    PublicProcedurePublication,
    PublicSignedDecision,
} from "../infrastructure/models/public-procedure-detail-read-models";

// Enum label maps for the detail page's server components. The versions dialog
// keeps its own copy built from the client barrel: the two localization barrels
// are not interchangeable — this one reaches `next/headers`, so it cannot be
// pulled into a client component, and the client one's `str` is undefined on the
// server, which silently renders every label empty rather than failing.

export const signedDecisionKindKeywords: Record<
    PublicSignedDecisionKind,
    Keyword
> = {
    [PublicSignedDecisionKind.Opening]:
        str.procedures.publicDetail.signedDecisions.openingDecision,
    [PublicSignedDecisionKind.Amendment]:
        str.procedures.publicDetail.signedDecisions.amendmentDecision,
    [PublicSignedDecisionKind.ConcessionaireSelection]:
        str.procedures.publicDetail.signedDecisions
            .concessionaireSelectionDecision,
    [PublicSignedDecisionKind.SecondRankConcessionaireSelection]:
        str.procedures.publicDetail.signedDecisions
            .secondRankConcessionaireSelectionDecision,
    [PublicSignedDecisionKind.Termination]:
        str.procedures.publicDetail.signedDecisions.terminationDecision,
};

const terminationDecisionTypeKeywords: Record<
    PublicTerminationDecisionType,
    Keyword
> = {
    [PublicTerminationDecisionType.TerminateOnly]:
        str.procedures.publicDetail.signedDecisions.terminationDecision,
    [PublicTerminationDecisionType.TerminateAndRepeatProcedure]:
        str.procedures.publicDetail.signedDecisions
            .terminationAndRepeatDecision,
    [PublicTerminationDecisionType.TerminateAndNewProcedure]:
        str.procedures.publicDetail.signedDecisions
            .terminationAndNewProcedureDecision,
};

// A termination decision is named by its type (ADR 0039), which also names the
// decision that opened a repeat procedure.
export function signedDecisionKeyword(
    decision: Pick<PublicSignedDecision, "kind" | "terminationDecisionType">,
): Keyword {
    if (
        decision.kind !== PublicSignedDecisionKind.Termination ||
        decision.terminationDecisionType === null
    ) {
        return signedDecisionKindKeywords[decision.kind];
    }

    return terminationDecisionTypeKeywords[decision.terminationDecisionType];
}

export const publicationKindKeywords: Record<
    PublicProcedurePublicationKind,
    Keyword
> = {
    [PublicProcedurePublicationKind.ConcessionNotice]:
        str.procedures.publicDetail.publications.concessionNotice,
    [PublicProcedurePublicationKind.Corrigendum]:
        str.procedures.publicDetail.publications.corrigendum,
};

// A repeat procedure is opened by its own notice, which the register names for
// what it is; every other opening notice and every corrigendum is named by its
// kind (docs/adr/0033-repeat-procedure-notice.md).
export function publicationKeyword(
    publication: Pick<PublicProcedurePublication, "kind" | "formKey">,
): Keyword {
    if (
        publication.kind === PublicProcedurePublicationKind.ConcessionNotice &&
        publication.formKey === BgPublicationFormKey.RepeatProcedureNotice
    ) {
        return str.procedures.publicDetail.publications.repeatProcedureNotice;
    }

    return publicationKindKeywords[publication.kind];
}

export const publicProcedureDocumentTypeKeywords: Record<
    PublicProcedureDocumentType,
    Keyword
> = {
    [PublicProcedureDocumentType.ConcessionDocumentation]:
        str.procedures.documents.types.concessionDocumentation,
    [PublicProcedureDocumentType.DocumentationAnnexes]:
        str.procedures.documents.types.documentationAnnexes,
    [PublicProcedureDocumentType.AmendedDocumentation]:
        str.procedures.documents.types.amendedDocumentation,
    [PublicProcedureDocumentType.AmendedDocumentationAnnexes]:
        str.procedures.documents.types.amendedDocumentationAnnexes,
    [PublicProcedureDocumentType.ConcessionJustification]:
        str.procedures.documents.types.concessionJustification,
    [PublicProcedureDocumentType.ClarificationsAndInfo]:
        str.procedures.documents.types.clarificationsAndInfo,
    [PublicProcedureDocumentType.SubmittedComplaints]:
        str.procedures.documents.types.submittedComplaints,
    [PublicProcedureDocumentType.ComplaintDecisions]:
        str.procedures.documents.types.complaintDecisions,
    [PublicProcedureDocumentType.ProcedureReport]:
        str.procedures.documents.types.procedureReport,
    [PublicProcedureDocumentType.Other]: str.procedures.documents.types.other,
};

export const complaintReviewBodyKeywords: Record<
    PublicComplaintReviewBody,
    Keyword
> = {
    [PublicComplaintReviewBody.Cpc]: str.procedures.complaints.reviewBodies.cpc,
    [PublicComplaintReviewBody.Sac]: str.procedures.complaints.reviewBodies.sac,
};

export const complaintDecisionTitleKeywords: Record<
    PublicComplaintDecisionType,
    Keyword
> = {
    [PublicComplaintDecisionType.Decision]:
        str.procedures.publicDetail.complaints.decision,
    [PublicComplaintDecisionType.Ruling]:
        str.procedures.publicDetail.complaints.ruling,
};
